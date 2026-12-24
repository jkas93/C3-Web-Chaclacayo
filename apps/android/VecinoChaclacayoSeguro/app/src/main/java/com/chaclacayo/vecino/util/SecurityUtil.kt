package com.chaclacayo.vecino.util

import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

object SecurityUtil {
    private val BASE64_DECODE_TABLE = IntArray(128) { -1 }.apply {
        val alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
        alphabet.forEachIndexed { index, ch -> this[ch.code] = index }
    }

    private fun decodeBase64(input: String): ByteArray {
        val clean = input.trim().filterNot { it.isWhitespace() }
        require(clean.length % 4 == 0) { "Invalid Base64 length" }
        if (clean.isEmpty()) return ByteArray(0)
        val padding = clean.takeLast(2).count { it == '=' }
        val out = ByteArray((clean.length / 4) * 3 - padding)
        var outIndex = 0
        var i = 0
        while (i < clean.length) {
            val c0 = decodeChar(clean[i])
            val c1 = decodeChar(clean[i + 1])
            val c2 = if (clean[i + 2] == '=') 0 else decodeChar(clean[i + 2])
            val c3 = if (clean[i + 3] == '=') 0 else decodeChar(clean[i + 3])
            val triple = (c0 shl 18) or (c1 shl 12) or (c2 shl 6) or c3
            out[outIndex++] = ((triple shr 16) and 0xFF).toByte()
            if (clean[i + 2] != '=') out[outIndex++] = ((triple shr 8) and 0xFF).toByte()
            if (clean[i + 3] != '=') out[outIndex++] = (triple and 0xFF).toByte()
            i += 4
        }
        return out
    }

    private fun decodeChar(ch: Char): Int {
        val code = ch.code
        if (code >= BASE64_DECODE_TABLE.size || BASE64_DECODE_TABLE[code] < 0) {
            throw IllegalArgumentException("Invalid Base64 char")
        }
        return BASE64_DECODE_TABLE[code]
    }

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
            val salt = decodeBase64(parts[2])
            val expected = decodeBase64(parts[3])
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
