package com.chaclacayo.vecino.data.remote

import android.content.Context
import android.content.SharedPreferences
import com.chaclacayo.vecino.data.model.Usuario
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import com.google.firebase.functions.FirebaseFunctionsException
import com.chaclacayo.vecino.util.SecurityUtil
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import java.util.TimeZone
import java.util.Calendar
import java.util.UUID
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

class AuthService(context: Context) {
    private val auth = FirebaseAuth.getInstance()
    private val db = FirebaseFirestore.getInstance()

    private fun isConnectivityFailure(error: Exception): Boolean {
        val message = error.message.orEmpty()
        return error is TimeoutCancellationException
            || message.contains("Failed to connect", ignoreCase = true)
            || message.contains("network error", ignoreCase = true)
            || message.contains("unable to resolve host", ignoreCase = true)
    }

    private fun accessConnectivityException() = Exception(
        "No se pudo conectar con el servicio de acceso. Verifique Internet o solicite a soporte de red habilitar www.googleapis.com por HTTPS."
    )

    // M21: EncryptedSharedPreferences para datos sensibles
    private val prefs: SharedPreferences = try {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "vecino_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    } catch (e: Exception) {
        // Fallback a prefs normales si falla el cifrado (dispositivos muy antiguos)
        context.getSharedPreferences("vecino_prefs", Context.MODE_PRIVATE)
    }

    // DEVICE-BINDING: Obtiene el UUID del dispositivo; lo genera la primera vez y lo persiste cifrado
    fun getOrCreateDeviceId(): String {
        val existing = prefs.getString("device_id", null)
        if (!existing.isNullOrEmpty()) return existing
        val newId = UUID.randomUUID().toString()
        prefs.edit().putString("device_id", newId).commit()
        return newId
    }

    // Las cuentas de vecinos son creadas exclusivamente desde C3. El DNI se
    // transforma en un identificador de Auth interno; la clave temporal nunca
    // se consulta ni se compara desde Firestore.
    private fun authEmailForDni(dni: String): String = "vecino.${dni}@c3-chaclacayo.local"

    private suspend fun signInWithTimeout(email: String, accessKey: String) = try {
        withTimeout(35_000) {
            auth.signInWithEmailAndPassword(email, accessKey).await()
        }
    } catch (e: Exception) {
        if (isConnectivityFailure(e)) throw accessConnectivityException()
        throw e
    }

    suspend fun loginWithDniAndAccessKey(dni: String, accessKey: String): Result<Boolean> {
        val cleanDni = dni.trim()
        return try {
            val authResult = signInWithTimeout(authEmailForDni(cleanDni), accessKey)
            val uid = authResult.user?.uid ?: return Result.failure(Exception("No se pudo validar la cuenta"))
            val doc = db.collection("usuarios").document(cleanDni).get().await()

            if (!doc.exists() || doc.getString("uid") != uid || doc.getBoolean("activo") == false) {
                auth.signOut()
                return Result.failure(Exception("Cuenta no autorizada o inactiva"))
            }

            FirebaseFunctions.getInstance().getHttpsCallable("sincronizarClaimsSesion").call().await()
            auth.currentUser?.getIdToken(true)?.await()
            prefs.edit().putBoolean("must_change_access_key", doc.getBoolean("debeCambiarClave") == true).apply()

            val currentDeviceId = getOrCreateDeviceId()
            try {
                FirebaseFunctions.getInstance()
                    .getHttpsCallable("vincularDispositivoVecino")
                    .call(mapOf("deviceId" to currentDeviceId))
                    .await()
            } catch (e: FirebaseFunctionsException) {
                if (e.code == FirebaseFunctionsException.Code.FAILED_PRECONDITION) {
                    auth.signOut()
                    return Result.failure(Exception(
                        "Esta cuenta ya está vinculada a otro dispositivo. Contacte a la central."
                    ))
                }
                throw e
            }

            setLoggedDni(cleanDni)
            syncPendingFcmToken(cleanDni)
            Result.success(true)
        } catch (e: Exception) {
            auth.signOut()
            Result.failure(e)
        }
    }

    suspend fun getUserProfile(): Usuario? {
        val dni = getLoggedDni()?.trim() ?: return null
        
        // Ensure auth is ready to satisfy Firestore rules
        if (auth.currentUser == null) {
            try {
                return null
            } catch (e: Exception) {
                e.printStackTrace()
                return null
            }
        }

        return try {
            val doc = db.collection("usuarios").document(dni).get().await()
            if (doc.exists()) {
                doc.toObject(Usuario::class.java)
            } else {
                null
            }
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    // M2: Verificar PIN hasheado
    suspend fun verifyPin(pin: String): PinResult {
        val dni = getLoggedDni()?.trim() ?: run {
            return PinResult.ERROR
        }
        
        val user = getUserProfile() ?: run {
            return PinResult.ERROR
        }

        val cleanPin = pin.trim()
        // El PIN de coacción siempre permanece disponible, incluso si el acceso
        // normal fue temporalmente limitado por intentos fallidos.
        if (SecurityUtil.verifyPin(cleanPin, dni, user.pinCoaccion)) {
            clearPinFailures()
            return PinResult.COACCION
        }
        val lockedUntil = prefs.getLong("pin_locked_until_ms", 0L)
        if (System.currentTimeMillis() < lockedUntil) return PinResult.BLOQUEADO
        if (SecurityUtil.verifyPin(cleanPin, dni, user.pinNormal)) {
            clearPinFailures()
            return PinResult.NORMAL
        }
        registerPinFailure()
        return PinResult.ERROR
    }

    private fun clearPinFailures() {
        prefs.edit().remove("pin_failed_attempts").remove("pin_locked_until_ms").apply()
    }

    private fun registerPinFailure() {
        val failures = prefs.getInt("pin_failed_attempts", 0) + 1
        val editor = prefs.edit()
        if (failures >= 5) {
            editor.putInt("pin_failed_attempts", 0)
                .putLong("pin_locked_until_ms", System.currentTimeMillis() + 30_000L)
        } else {
            editor.putInt("pin_failed_attempts", failures)
        }
        editor.apply()
    }

    // El cambio se verifica, cifra y audita en backend; el cliente ya no puede
    // escribir hashes directamente en Firestore.
    suspend fun updateNormalPin(currentPin: String, newPin: String): Result<Boolean> {
        if (getLoggedDni().isNullOrBlank() || auth.currentUser == null) {
            return Result.failure(Exception("Sesión inválida"))
        }
        return try {
            FirebaseFunctions.getInstance()
                .getHttpsCallable("cambiarPinVecino")
                .call(mapOf("pinActual" to currentPin.trim(), "pinNuevo" to newPin.trim()))
                .await()
            clearPinFailures()
            Result.success(true)
        } catch (e: Exception) {
            e.printStackTrace()
            Result.failure(e)
        }
    }

    fun getPeruTimestamp(): Long {
        val calendar = Calendar.getInstance(TimeZone.getTimeZone("America/Lima"))
        return calendar.timeInMillis
    }

    private fun setLoggedDni(dni: String?) {
        prefs.edit().putString("logged_dni", dni).commit()
    }

    fun getLoggedDni(): String? {
        return prefs.getString("logged_dni", null)
    }

    fun getCurrentUserUid(): String? {
        return auth.currentUser?.uid
    }

    fun requiresAccessKeyChange(): Boolean {
        return prefs.getBoolean("must_change_access_key", false)
    }

    suspend fun updateInitialAccessKey(newAccessKey: String): Result<Unit> {
        if (newAccessKey.length < 8) {
            return Result.failure(Exception("La nueva clave debe tener al menos 8 caracteres"))
        }
        if (auth.currentUser == null) return Result.failure(Exception("No existe una sesión activa"))
        if (getLoggedDni() == null) return Result.failure(Exception("No existe un DNI asociado"))
        return try {
            FirebaseFunctions.getInstance()
                .getHttpsCallable("cambiarClaveInicialVecino")
                .call(mapOf("nuevaClave" to newAccessKey))
                .await()

            // El cambio administrativo revoca los refresh tokens. Auth 24.1
            // reautentica por el endpoint vigente y deja una sesión renovada.
            val dni = getLoggedDni()
                ?: return Result.failure(Exception("No existe un DNI asociado"))
            auth.signOut()
            signInWithTimeout(authEmailForDni(dni), newAccessKey)
            prefs.edit().putBoolean("must_change_access_key", false).apply()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun logout() {
        auth.signOut()
        setLoggedDni(null)
        prefs.edit().remove("must_change_access_key").apply()
    }

    // S1: Sincronizar token FCM pendiente con Firestore
    private suspend fun syncPendingFcmToken(dni: String) {
        try {
            val pendingToken = prefs.getString("pending_fcm_token", null)
            if (pendingToken != null) {
                db.collection("usuarios").document(dni)
                    .update("tokenFCM", pendingToken).await()
                prefs.edit().remove("pending_fcm_token").apply()
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}

enum class PinResult {
    NORMAL, COACCION, BLOQUEADO, ERROR
}
