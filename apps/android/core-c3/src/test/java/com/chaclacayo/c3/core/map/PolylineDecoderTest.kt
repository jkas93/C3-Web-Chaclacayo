package com.chaclacayo.c3.core.map

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PolylineDecoderTest {
    @Test
    fun `decodes standard encoded polyline and ignores empty input`() {
        assertTrue(PolylineDecoder.decode("").isEmpty())
        val points = PolylineDecoder.decode("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
        assertEquals(3, points.size)
        assertEquals(38.5, points[0].latitude, 0.001)
        assertEquals(-120.2, points[0].longitude, 0.001)
        assertEquals(43.252, points[2].latitude, 0.001)
        assertEquals(-126.453, points[2].longitude, 0.001)
    }

    @Test
    fun `malformed truncated polyline returns empty safely`() {
        assertTrue(PolylineDecoder.decode("_p~").isEmpty())
    }
}
