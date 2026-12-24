package com.chaclacayo.patrullaje.data.remote

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.chaclacayo.patrullaje.data.model.Patrullero
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout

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

    private val prefs = try {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "patrullaje_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    } catch (e: Exception) {
        context.getSharedPreferences("patrullaje_prefs", Context.MODE_PRIVATE)
    }

    suspend fun login(email: String, password: String): Result<Patrullero> {
        return try {
            val authResult = try {
                withTimeout(35_000) {
                    auth.signInWithEmailAndPassword(email.trim(), password).await()
                }
            } catch (e: Exception) {
                if (isConnectivityFailure(e)) throw accessConnectivityException()
                throw e
            }
            val uid = authResult.user?.uid ?: throw Exception("Error de autenticación")

            // Verificar que exista en la colección de patrulleros
            val docSnap = db.collection("patrulleros").document(uid).get().await()
            if (!docSnap.exists()) {
                auth.signOut()
                throw Exception("Usuario no autorizado como Patrullero")
            }

            val patrullero = docSnap.toObject(Patrullero::class.java) 
                ?: throw Exception("Perfil de patrullero corrupto")

            FirebaseFunctions.getInstance().getHttpsCallable("sincronizarClaimsSesion").call().await()
            auth.currentUser?.getIdToken(true)?.await()

            setLoggedUid(uid)
            Result.success(patrullero)
        } catch (e: Exception) {
            auth.signOut()
            e.printStackTrace()
            Result.failure(e)
        }
    }

    suspend fun updateTokenFCM(token: String) {
        val uid = getLoggedUid() ?: return
        try {
            db.collection("patrulleros").document(uid).update("tokenFCM", token).await()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun updatePassword(newPin: String): Result<Unit> {
        val user = auth.currentUser ?: return Result.failure(Exception("No hay usuario autenticado"))
        return try {
            try {
                withTimeout(35_000) { user.updatePassword(newPin).await() }
            } catch (e: Exception) {
                if (isConnectivityFailure(e)) {
                    throw Exception("No se pudo conectar para actualizar la clave. Verifique Internet o contacte a soporte de red.")
                }
                throw e
            }
            Result.success(Unit)
        } catch (e: Exception) {
            e.printStackTrace()
            Result.failure(e)
        }
    }

    fun getLoggedUid(): String? {
        return auth.currentUser?.uid ?: prefs.getString("logged_uid", null)
    }

    private fun setLoggedUid(uid: String?) {
        prefs.edit().putString("logged_uid", uid).apply()
    }

    fun logout() {
        auth.signOut()
        setLoggedUid(null)
    }
}
