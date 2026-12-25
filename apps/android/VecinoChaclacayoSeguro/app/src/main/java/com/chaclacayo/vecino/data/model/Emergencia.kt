package com.chaclacayo.vecino.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

import androidx.annotation.Keep
import com.google.firebase.firestore.IgnoreExtraProperties

// P3: Agregados vecinoDni/vecinoNombre para identificación legible en Web-C3
// C4: Agregados latitudActual/longitudActual para tracking en tiempo real
@Keep
@IgnoreExtraProperties
@Entity(tableName = "emergencias")
data class Emergencia(
    @PrimaryKey
    val id: String = "",
    val vecinoId: String = "",
    val vecinoDni: String = "",
    val vecinoNombre: String = "",
    val latitud: Double = 0.0,
    val longitud: Double = 0.0,
    val ubicacionDisponible: Boolean = true,
    val latitudActual: Double? = null,
    val longitudActual: Double? = null,
    val estado: String = "PENDIENTE",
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
    // Usamos String delimitado por comas porque Room no soporta List nativo sin TypeConverters
    val evidenciasAudioUrlsCsv: String = ""
) {
    // Helper para convertir la lista
    val evidenciasAudioUrls: List<String>
        get() = if (evidenciasAudioUrlsCsv.isBlank()) emptyList() else evidenciasAudioUrlsCsv.split(",")
}
