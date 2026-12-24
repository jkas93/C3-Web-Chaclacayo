package com.chaclacayo.vecino.util

import android.util.Base64
import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

object SecurityUtil {
    fun hashPin(pin: String, dni: String): String {
        val bytes = MessageDigest.getInstance("SHA-256")
            .digest("$dni:$pin".toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    fun verifyPin(pin: String, dni: String, storedHash: String): Boolean {
        if (storedHash.matches(Regex("^[a-fA-F0-9]{64}$"))) {
            return MessageDigest.isEqual(
                hashPin(pin, dni).toByteArray(Charsets.US_ASCII),
                storedHash.lowercase().toByteArray(Charsets.US_ASCII)
            )
        }
        val parts = storedHash.split('$')
        if (parts.size != 4 || parts[0] != "pbkdf2_sha256") return false
        val iterations = parts[1].toIntOrNull() ?: return false
        if (iterations !in 100_000..1_000_000) return false
        return try {
            val salt = Base64.decode(parts[2], Base64.NO_WRAP)
            val expected = Base64.decode(parts[3], Base64.NO_WRAP)
            val spec = PBEKeySpec("$dni:$pin".toCharArray(), salt, iterations, expected.size * 8)
            val actual = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec).encoded
            spec.clearPassword()
            MessageDigest.isEqual(actual, expected)
        } catch (_: Exception) {
            false
        }
    }
}
