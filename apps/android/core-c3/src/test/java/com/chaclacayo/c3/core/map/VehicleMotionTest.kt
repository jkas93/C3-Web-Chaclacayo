package com.chaclacayo.c3.core.map

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VehicleMotionTest {
    @Test
    fun `snaps along forward route keeping corner vertex`() {
        val a = RoadPoint(-11.9765, -76.7725)
        val corner = RoadPoint(-11.9765, -76.7720)
        val b = RoadPoint(-11.9760, -76.7720)
        val path = VehicleMotion.path(a, b, listOf(a, corner, b), 90f)
        assertTrue(path.contains(corner))
        val (middle, _) = VehicleMotion.sample(path, 0.5f)
        assertTrue(VehicleMotion.distance(middle, corner) < 1)
    }

    @Test
    fun `falls back to direct segment when off-route or backward`() {
        val a = RoadPoint(0.0, 0.0)
        val b = RoadPoint(0.0, 0.001)
        assertEquals(listOf(a, b), VehicleMotion.path(a, b, listOf(RoadPoint(0.0, 0.01), RoadPoint(0.001, 0.01)), 0f))
        assertEquals(listOf(a, b), VehicleMotion.path(a, b, listOf(a, b), 180f))
    }

    @Test
    fun `angleDelta chooses shortest rotation direction`() {
        assertEquals(2f, VehicleMotion.angleDelta(359f, 1f), 0.001f)
        assertEquals(-2f, VehicleMotion.angleDelta(1f, 359f), 0.001f)
        assertEquals(-2f, VehicleMotion.angleDelta(1081f, 359f), 0.001f)
    }
}
