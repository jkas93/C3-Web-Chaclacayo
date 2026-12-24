package com.chaclacayo.patrullaje

import com.chaclacayo.patrullaje.domain.UnidadAvailabilityPolicy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class UnidadAvailabilityPolicyTest {
    @Test
    fun `nextRequestedStatus toggles between FUERA_DE_SERVICIO and DISPONIBLE`() {
        assertEquals("DISPONIBLE", UnidadAvailabilityPolicy.nextRequestedStatus("FUERA_DE_SERVICIO"))
        assertEquals("FUERA_DE_SERVICIO", UnidadAvailabilityPolicy.nextRequestedStatus("DISPONIBLE"))
        assertEquals("FUERA_DE_SERVICIO", UnidadAvailabilityPolicy.nextRequestedStatus("EN_SERVICIO"))
    }

    @Test
    fun `usableGpsSample enforces 10s staleness and 40m accuracy limits`() {
        assertTrue(UnidadAvailabilityPolicy.usableGpsSample(0, 12f))
        assertTrue(UnidadAvailabilityPolicy.usableGpsSample(10_000, 40f))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(-1, 5f))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(10_001, 5f))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(1_000, 40.5f))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(1_000, Float.NaN))
    }

    @Test
    fun `reasonFor only populates manual off-duty reason`() {
        assertEquals("", UnidadAvailabilityPolicy.reasonFor("DISPONIBLE"))
        assertEquals("CAMBIO_MANUAL_DESDE_UNIDAD", UnidadAvailabilityPolicy.reasonFor("FUERA_DE_SERVICIO"))
    }
}
