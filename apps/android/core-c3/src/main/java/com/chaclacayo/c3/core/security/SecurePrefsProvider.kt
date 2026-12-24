package com.chaclacayo.c3.core.security

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.security.GeneralSecurityException

/**
 * Provides hardware-backed EncryptedSharedPreferences without ever falling back to
 * plaintext SharedPreferences on disk. If an Android Keystore keyset becomes corrupted
 * after backup restore or OS key rotation, the corrupted encrypted file is cleared once
 * and recreated securely.
 */
object SecurePrefsProvider {
    fun create(context: Context, fileName: String): SharedPreferences {
        return try {
            buildEncryptedPrefs(context, fileName)
        } catch (ex: GeneralSecurityException) {
            context.deleteSharedPreferences(fileName)
            try {
                buildEncryptedPrefs(context, fileName)
            } catch (retryEx: Exception) {
                throw SecurityException(
                    "No se pudo inicializar el almacenamiento cifrado ($fileName)",
                    retryEx
                )
            }
        }
    }

    private fun buildEncryptedPrefs(context: Context, fileName: String): SharedPreferences {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        return EncryptedSharedPreferences.create(
            context,
            fileName,
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }
}
