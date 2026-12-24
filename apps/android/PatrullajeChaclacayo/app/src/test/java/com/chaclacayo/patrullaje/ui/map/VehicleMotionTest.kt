package com.chaclacayo.patrullaje.ui.map

import org.junit.Assert.*
import org.junit.Test

class VehicleMotionTest {
    @Test fun followsCornerInsteadOfCuttingAcrossBlock() {
        val a = RoadPoint(0.0, 0.0)
        val corner = RoadPoint(0.001, 0.0)
        val b = RoadPoint(0.001, 0.001)
        val path = VehicleMotion.path(a, b, listOf(a, corner, b), 90f)
        assertTrue(path.contains(corner))
        val (middle, _) = VehicleMotion.sample(path, 0.5f)
        assertTrue(VehicleMotion.distance(middle, corner) < 1)
    }

    @Test fun doesNotSnapToDistantOrOppositeStreet() {
        val a = RoadPoint(0.0, 0.0)
        val b = RoadPoint(0.001, 0.0)
        assertEquals(listOf(a, b), VehicleMotion.path(a, b, listOf(RoadPoint(0.0, 0.01), RoadPoint(0.001, 0.01)), 0f))
        assertEquals(listOf(a, b), VehicleMotion.path(a, b, listOf(a, b), 180f))
    }

    @Test fun turnsThroughShortestAngle() {
        assertEquals(2f, VehicleMotion.angleDelta(359f, 1f), 0.001f)
        assertEquals(-2f, VehicleMotion.angleDelta(1f, 359f), 0.001f)
        assertEquals(-2f, VehicleMotion.angleDelta(1081f, 359f), 0.001f)
    }

    @Test fun clampsProgressAndDoesNotExtrapolate() {
        val a = RoadPoint(-12.0, -77.0)
        val b = RoadPoint(-11.999, -77.0)
        assertEquals(a, VehicleMotion.sample(listOf(a, b), -1f).first)
        assertEquals(b, VehicleMotion.sample(listOf(a, b), 2f).first)
    }
}
