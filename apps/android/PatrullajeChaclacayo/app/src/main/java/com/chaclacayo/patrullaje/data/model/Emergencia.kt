package com.chaclacayo.patrullaje.data.model

// P3: Standardized with Vecino and Web-C3 — added vecinoDni, vecinoNombre
import androidx.annotation.Keep
import com.google.firebase.firestore.IgnoreExtraProperties

@Keep
@IgnoreExtraProperties
data class Emergencia(
    val id: String = "",
    val vecinoId: String = "",
    val vecinoDni: String = "",
    val vecinoNombre: String = "",
    val latitud: Double = 0.0,
    val longitud: Double = 0.0,
    val ubicacionDisponible: Boolean = true,
    val latitudActual: Double? = null,
    val longitudActual: Double? = null,
    val estado: String = "PENDIENTE", // PENDIENTE, DESPACHADA, EN_SITIO, RESUELTA, COACCION, CANCELADA
    val esCoaccion: Boolean = false,
    val prioridad: String = "P2",
    val tipo: String = "SOS",
    val audioUrl: String? = null,
    val patrullaAsignadaId: String? = null,
    val patrullaApoyoId: String? = null,
    val unidadAsignada: Map<String, Any>? = null,
    val timestampMs: Long = 0L,
    val timestampClienteMs: Long? = null,
    val recibidoEnMs: Long? = null,
    val ultimaActualizacionMs: Long? = null,

    // ⏱️ SLA y Tiempos
    val horaAsignacionMs: Long? = null,
    val horaLlegadaMs: Long? = null,
    val horaSinUnidadMs: Long? = null,
    val etaMinutos: Int? = null,
    val rutaDisponible: Boolean = false,
    val progresoRutaPct: Int? = null,
    val distanciaMetros: Int? = null,
    val distanciaAsignacionMetros: Int? = null,
    val gpsAsignacionCapturadoEnMs: Long? = null,
    val rutaActualizadaEnMs: Long? = null,
    val criterioAsignacion: String? = null,
    val notificacionDespacho: String? = null,
    val gestionadoPor: String? = null,
    val requiereEscalamiento: Boolean = false,
    val creadoDesdeDispositivoVinculado: Boolean = false,

    // ⭐ Scoring y Confiabilidad
    val esFalsaAlarma: Boolean? = null,
    val vecinoTrustScore: Int = 100,

    // 📸 Multimedia (Grabación Silenciosa)
    val evidenciasAudioUrls: List<String> = emptyList()
)
