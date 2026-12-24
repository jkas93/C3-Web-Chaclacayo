package com.chaclacayo.patrullaje

import com.chaclacayo.patrullaje.domain.UnidadAvailabilityPolicy
import org.junit.Assert.*
import org.junit.Test

class GpsRequirementTest {
    @Test fun acceptsRecentAccurateSample() {
        assertTrue(UnidadAvailabilityPolicy.usableGpsSample(1_000, 10f))
    }
    @Test fun rejectsStaleOrFutureSample() {
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(10_001, 10f))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(-1, 10f))
    }
    @Test fun rejectsBadAccuracy() {
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(0, 41f))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(0, Float.NaN))
        assertFalse(UnidadAvailabilityPolicy.usableGpsSample(0, -1f))
    }
}
