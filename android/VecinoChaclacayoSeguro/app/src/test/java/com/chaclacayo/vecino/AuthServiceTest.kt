package com.chaclacayo.vecino

import com.chaclacayo.vecino.util.SecurityUtil
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AuthServiceTest {
    @Test
    fun `hash PIN uses DNI salt and stable SHA-256 contract`() {
        val hash = SecurityUtil.hashPin("1234", "77777777")
        assertEquals("cd1ac2fcb4c1785eae78207bb92155a2abac621564f360add2893c0c91d66d6d", hash)
        assertNotEquals(hash, SecurityUtil.hashPin("1234", "88888888"))
        assertNotEquals(hash, SecurityUtil.hashPin("4321", "77777777"))
    }

    @Test
    fun `legacy PIN verification stays compatible during migration`() {
        val hash = SecurityUtil.hashPin("1234", "77777777")
        assertTrue(SecurityUtil.verifyPin("1234", "77777777", hash))
        assertFalse(SecurityUtil.verifyPin("4321", "77777777", hash))
    }
}
