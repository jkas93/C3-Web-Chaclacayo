package com.chaclacayo.vecino

import android.content.Intent
import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.chaclacayo.vecino.data.remote.AuthService
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class LoginUatTest {

    private fun credentials(): Pair<String, String> {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val file = File(context.filesDir, "uat-credentials.json")
        require(file.isFile) { "Faltan las credenciales UAT instrumentales" }
        val json = JSONObject(file.readText())
        return json.getString("neighborDni") to json.getString("neighborPassword")
    }

    private fun credentialValue(name: String): String {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        return JSONObject(File(context.filesDir, "uat-credentials.json").readText()).getString(name)
    }

    private fun waitForText(text: String, timeoutMs: Long = 15_000): AccessibilityNodeInfo? {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        val deadline = SystemClock.uptimeMillis() + timeoutMs
        while (SystemClock.uptimeMillis() < deadline) {
            val node = automation.rootInActiveWindow
                ?.findAccessibilityNodeInfosByText(text)
                ?.firstOrNull { it.text?.toString() == text || it.contentDescription?.toString() == text }
            if (node != null) return node
            SystemClock.sleep(150)
        }
        return null
    }

    @Test
    fun appCheckCanIssueToken() = runBlocking {
        val token = withTimeout(30_000) {
            FirebaseAppCheck.getInstance().getAppCheckToken(false).await()
        }

        assertTrue("App Check devolvió un token vacío", token.token.isNotBlank())
    }

    @Test
    fun unitCredentialCanSignInThroughVecinoFirebaseApp() = runBlocking {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val json = JSONObject(File(context.filesDir, "uat-credentials.json").readText())
        val auth = FirebaseAuth.getInstance()

        val result = withTimeout(45_000) {
            auth.signInWithEmailAndPassword(
                json.getString("unitEmail").trim(),
                json.getString("unitPassword")
            ).await()
        }

        assertTrue("Firebase Auth no devolviÃ³ UID", !result.user?.uid.isNullOrBlank())
        auth.signOut()
    }

    @Test
    fun syntheticNeighborCanStartSessionAndBindDevice() = runBlocking {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val (dni, password) = credentials()
        val authService = AuthService(context)

        val result = withTimeout(60_000) {
            authService.loginWithDniAndAccessKey(dni, password)
        }

        assertTrue(
            "No se pudo iniciar la sesión del vecino sintético: " +
                result.exceptionOrNull()?.message,
            result.isSuccess && result.getOrDefault(false)
        )
        assertEquals("La sesión no quedó persistida", dni, authService.getLoggedDni())
    }

    @Test
    fun mandatoryAccessKeyCanBeChanged() = runBlocking {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val authService = AuthService(context)
        require(authService.requiresAccessKeyChange()) {
            "La cuenta UAT no requiere cambio de clave"
        }
        val newAccessKey = "Uat!" + UUID.randomUUID().toString()
            .replace("-", "")
            .take(24)
        val currentKeyFile = File(context.filesDir, "uat-neighbor-current-key.txt")
        currentKeyFile.writeText(newAccessKey)

        val result = withTimeout(45_000) {
            authService.updateInitialAccessKey(newAccessKey)
        }

        assertTrue(
            "No se pudo cambiar la clave UAT: ${result.exceptionOrNull()?.message}",
            result.isSuccess
        )
        assertTrue(
            "La cuenta continúa marcada para cambio de clave",
            !authService.requiresAccessKeyChange()
        )
    }

    @Test
    fun personalKeyAndNormalPinOpenOperationalHome() = runBlocking {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val currentKey = File(context.filesDir, "uat-neighbor-current-key.txt")
        require(currentKey.isFile) { "Falta la clave personal UAT privada" }

        val authService = AuthService(context)
        val login = withTimeout(60_000) {
            authService.loginWithDniAndAccessKey(credentialValue("neighborDni"), currentKey.readText())
        }
        assertTrue("No se pudo reanudar la sesión con la clave personal", login.isSuccess)
        assertTrue("La cuenta volvió a exigir una clave temporal", !authService.requiresAccessKeyChange())

        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            ?: error("No existe actividad de inicio")
        instrumentation.startActivitySync(launchIntent)
        assertTrue("No apareció la verificación de PIN", waitForText("Ingresa tu PIN") != null)

        credentialValue("pinNormal").forEach { digit ->
            val key = waitForText(digit.toString(), 5_000)
                ?: error("No apareció una tecla del PIN")
            assertTrue("No se pudo pulsar una tecla del PIN", key.performAction(AccessibilityNodeInfo.ACTION_CLICK))
            SystemClock.sleep(120)
        }

        assertTrue("No apareció el servicio SALUD", waitForText("SALUD", 20_000) != null)
        assertTrue("No apareció el servicio BOMBEROS", waitForText("BOMBEROS", 5_000) != null)
    }
}
