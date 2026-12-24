package com.chaclacayo.patrullaje.data.model

// P3: Standardized with Vecino and Web-C3 — added vecinoDni, vecinoNombre
import androidx.annotation.Keep

@Keep
data class Emergencia(
    val id: String = "",
    val vecinoId: String = "",
    val vecinoDni: String = "",
    val vecinoNombre: String = "",
    val latitud: Double = 0.0,
    val longitud: Double = 0.0,
    val latitudActual: Double? = null,
    val longitudActual: Double? = null,
    val estado: String = "PENDIENTE", // PENDIENTE, DESPACHADA, EN_SITIO, RESUELTA, COACCION, CANCELADA
    val esCoaccion: Boolean = false,
    val tipo: String = "SOS",
    val audioUrl: String? = null,
    val patrullaAsignadaId: String? = null,
    val patrullaApoyoId: String? = null,
    val timestampMs: Long = 0L,
    
    // ⏱️ SLA y Tiempos
    val horaAsignacionMs: Long? = null,
    val horaLlegadaMs: Long? = null,
    val etaMinutos: Int? = null,
    
    // ⭐ Scoring y Confiabilidad
    val esFalsaAlarma: Boolean? = null,
    val vecinoTrustScore: Int = 100,
    
    // 📸 Multimedia (Grabación Silenciosa)
    val evidenciasAudioUrls: List<String> = emptyList()
)
