package com.chaclacayo.vecino.data.remote

import com.chaclacayo.vecino.data.model.Emergencia
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FirestoreServicePayloadTest {
    @Test
    fun availableLocationIncludesValidatedCoordinates() {
        val payload = construirPayloadEmergencia(
            Emergencia(
                id = "emergencia-1",
                latitud = -11.9765,
                longitud = -76.7725,
                ubicacionDisponible = true
            ),
            "device-1"
        )

        assertEquals(true, payload["ubicacionDisponible"])
        assertEquals(-11.9765, payload["latitud"])
        assertEquals(-76.7725, payload["longitud"])
    }

    @Test
    fun unavailableLocationNeverSendsZeroCoordinates() {
        val payload = construirPayloadEmergencia(
            Emergencia(
                id = "emergencia-2",
                latitud = 0.0,
                longitud = 0.0,
                ubicacionDisponible = false
            ),
            "device-1"
        )

        assertEquals(false, payload["ubicacionDisponible"])
        assertFalse(payload.containsKey("latitud"))
        assertFalse(payload.containsKey("longitud"))
        assertTrue(payload.containsKey("deviceId"))
    }
}
