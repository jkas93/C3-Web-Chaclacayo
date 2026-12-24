package com.chaclacayo.patrullaje

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.google.firebase.FirebaseApp
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class LoginUatTest {

    private fun credentials(): Pair<String, String> {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val arguments = InstrumentationRegistry.getArguments()
        val argumentEmail = arguments.getString("unitEmail")
        val argumentPassword = arguments.getString("unitPassword")
        if (!argumentEmail.isNullOrBlank() && !argumentPassword.isNullOrBlank()) {
            return argumentEmail to argumentPassword
        }

        val credentialsFile = File(
            instrumentation.targetContext.filesDir,
            "uat-credentials.json"
        )
        require(credentialsFile.isFile) {
            "Faltan las credenciales UAT instrumentales"
        }
        val json = JSONObject(credentialsFile.readText())
        return json.getString("unitEmail") to json.getString("unitPassword")
    }

    @Test
    fun appCheckCanIssueToken() = runBlocking {
        val token = withTimeout(30_000) {
            FirebaseAppCheck.getInstance().getAppCheckToken(false).await()
        }

        assertTrue("App Check devolvió un token vacío", token.token.isNotBlank())
    }

    @Test
    fun firebaseAuthCanSignIn() = runBlocking {
        val (email, password) = credentials()
        val auth = FirebaseAuth.getInstance()

        val result = withTimeout(45_000) {
            auth.signInWithEmailAndPassword(email.trim(), password).await()
        }

        assertTrue("Firebase Auth no devolvió UID", !result.user?.uid.isNullOrBlank())
        auth.signOut()
    }

    @Test
    fun firebaseAuthTaskCompletesWithoutCoroutines() {
        val (email, password) = credentials()
        val auth = FirebaseAuth.getInstance()
        val latch = CountDownLatch(1)
        var success = false

        auth.signInWithEmailAndPassword(email.trim(), password)
            .addOnCompleteListener({ runnable -> runnable.run() }) { task ->
                success = task.isSuccessful && !task.result.user?.uid.isNullOrBlank()
                latch.countDown()
            }

        assertTrue("Firebase Auth Task no terminó en 45 segundos", latch.await(45, TimeUnit.SECONDS))
        assertTrue("Firebase Auth Task terminó con error", success)
        auth.signOut()
    }

    @Test
    fun firebaseAuthRestEndpointIsReachable() = runBlocking {
        val (email, password) = credentials()
        val apiKey = requireNotNull(FirebaseApp.getInstance().options.apiKey)
        val appCheckToken = withTimeout(30_000) {
            FirebaseAppCheck.getInstance().getAppCheckToken(false).await().token
        }

        val responseCode = withTimeout(30_000) {
            withContext(Dispatchers.IO) {
                val connection = URL(
                    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$apiKey"
                ).openConnection() as HttpURLConnection
                try {
                    connection.requestMethod = "POST"
                    connection.connectTimeout = 15_000
                    connection.readTimeout = 15_000
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.setRequestProperty("X-Firebase-AppCheck", appCheckToken)
                    val body = JSONObject()
                        .put("email", email.trim())
                        .put("password", password)
                        .put("returnSecureToken", true)
                        .toString()
                    connection.outputStream.use { it.write(body.toByteArray()) }
                    connection.responseCode
                } finally {
                    connection.disconnect()
                }
            }
        }

        assertTrue("Identity Toolkit REST respondió HTTP $responseCode", responseCode == 200)
    }

    @Test
    fun firebaseAuthLegacyAndSecureTokenEndpointsAreReachable() = runBlocking {
        val (email, password) = credentials()
        val apiKey = requireNotNull(FirebaseApp.getInstance().options.apiKey)
        val appCheckToken = withTimeout(30_000) {
            FirebaseAppCheck.getInstance().getAppCheckToken(false).await().token
        }

        val result = withTimeout(30_000) {
            withContext(Dispatchers.IO) {
                val signIn = URL(
                    "https://www.googleapis.com/identitytoolkit/v3/relyingparty/verifyPassword?key=$apiKey"
                ).openConnection() as HttpURLConnection
                val signInBody = try {
                    signIn.requestMethod = "POST"
                    signIn.connectTimeout = 15_000
                    signIn.readTimeout = 15_000
                    signIn.doOutput = true
                    signIn.setRequestProperty("Content-Type", "application/json")
                    signIn.setRequestProperty("X-Firebase-AppCheck", appCheckToken)
                    val body = JSONObject()
                        .put("email", email.trim())
                        .put("password", password)
                        .put("returnSecureToken", true)
                        .toString()
                    signIn.outputStream.use { it.write(body.toByteArray()) }
                    require(signIn.responseCode == 200) {
                        "Identity Toolkit legacy respondió HTTP ${signIn.responseCode}"
                    }
                    signIn.inputStream.bufferedReader().use { it.readText() }
                } finally {
                    signIn.disconnect()
                }

                val refreshToken = JSONObject(signInBody).getString("refreshToken")
                val refresh = URL(
                    "https://securetoken.googleapis.com/v1/token?key=$apiKey"
                ).openConnection() as HttpURLConnection
                try {
                    refresh.requestMethod = "POST"
                    refresh.connectTimeout = 15_000
                    refresh.readTimeout = 15_000
                    refresh.doOutput = true
                    refresh.setRequestProperty(
                        "Content-Type",
                        "application/x-www-form-urlencoded"
                    )
                    refresh.setRequestProperty("X-Firebase-AppCheck", appCheckToken)
                    val form = "grant_type=refresh_token&refresh_token=" +
                        URLEncoder.encode(refreshToken, "UTF-8")
                    refresh.outputStream.use { it.write(form.toByteArray()) }
                    refresh.responseCode
                } finally {
                    refresh.disconnect()
                }
            }
        }

        assertTrue("Secure Token respondió HTTP $result", result == 200)
    }

    @Test
    fun syntheticUnitCanStartSession() = runBlocking {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val (email, password) = credentials()
        val authService = AuthService(instrumentation.targetContext)

        val result = withTimeout(45_000) {
            authService.login(email, password)
        }

        assertTrue(
            "No se pudo autenticar la unidad sintética: ${result.exceptionOrNull()?.message}",
            result.isSuccess
        )
        assertTrue(
            "La sesión autenticada no quedó persistida",
            !authService.getLoggedUid().isNullOrBlank()
        )
    }
}
