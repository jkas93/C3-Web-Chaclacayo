package com.chaclacayo.patrullaje

import com.chaclacayo.patrullaje.domain.UnidadAvailabilityPolicy
import org.junit.Assert.assertEquals
import org.junit.Test

class AlarmServiceTest {
    @Test
    fun `availability policy never requests EN_SERVICIO from the client`() {
        assertEquals("DISPONIBLE", UnidadAvailabilityPolicy.nextRequestedStatus("FUERA_DE_SERVICIO"))
        assertEquals("FUERA_DE_SERVICIO", UnidadAvailabilityPolicy.nextRequestedStatus("DISPONIBLE"))
        assertEquals("FUERA_DE_SERVICIO", UnidadAvailabilityPolicy.nextRequestedStatus("EN_SERVICIO"))
        assertEquals("", UnidadAvailabilityPolicy.reasonFor("DISPONIBLE"))
        assertEquals("CAMBIO_MANUAL_DESDE_UNIDAD", UnidadAvailabilityPolicy.reasonFor("FUERA_DE_SERVICIO"))
    }
}
