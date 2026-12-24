package com.chaclacayo.patrullaje.domain

object UnidadAvailabilityPolicy {
    fun usableGpsSample(ageMs: Long, accuracyMeters: Float): Boolean =
        ageMs in 0..10_000 && accuracyMeters.isFinite() && accuracyMeters in 0f..40f

    fun nextRequestedStatus(currentStatus: String): String =
        if (currentStatus == "FUERA_DE_SERVICIO") "DISPONIBLE" else "FUERA_DE_SERVICIO"

    fun reasonFor(status: String): String =
        if (status == "FUERA_DE_SERVICIO") "CAMBIO_MANUAL_DESDE_UNIDAD" else ""
}
