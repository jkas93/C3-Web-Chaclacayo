package com.chaclacayo.vecino

import com.chaclacayo.vecino.util.SecurityUtil
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

class SecurityUtilTest {
    @Test
    fun `verifyPin rejects malformed pbkdf2 payloads`() {
        assertFalse(SecurityUtil.verifyPin("1234", "77777777", ""))
        assertFalse(SecurityUtil.verifyPin("1234", "77777777", "pbkdf2_sha256\$10\$salt\$hash"))
        assertFalse(SecurityUtil.verifyPin("1234", "77777777", "invalid_format"))
    }

    @Test
    fun `verifyPin validates pbkdf2_sha256 hashes generated with DNI salt`() {
        val salt = "0123456789abcdef".toByteArray(Charsets.UTF_8)
        val iterations = 100_000
        val spec = PBEKeySpec("77777777:4321".toCharArray(), salt, iterations, 256)
        val digest = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
        spec.clearPassword()

        val stored = "pbkdf2_sha256\$${iterations}\$${Base64.getEncoder().encodeToString(salt)}\$${Base64.getEncoder().encodeToString(digest)}"
        assertTrue(SecurityUtil.verifyPin("4321", "77777777", stored))
        assertFalse(SecurityUtil.verifyPin("1234", "77777777", stored))
        assertFalse(SecurityUtil.verifyPin("4321", "88888888", stored))
    }
}
