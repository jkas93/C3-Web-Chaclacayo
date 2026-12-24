package com.chaclacayo.patrullaje.data.model

import androidx.annotation.Keep

@Keep
data class Patrullero(
    val uid: String = "",
    val nombre: String = "",
    val latitud: Double = 0.0,
    val longitud: Double = 0.0,
    val estado: String = "FUERA_DE_SERVICIO",           // DISPONIBLE, EN_SERVICIO, FUERA_DE_SERVICIO
    val tipoServicio: String = "POLICIA",               // POLICIA, SALUD, BOMBEROS
    val tokenFCM: String = "",
    val turno: String = "DIA",                          // DIA, NOCHE
    val fotoUrl: String? = null,
    val ultimaActualizacion: Long = System.currentTimeMillis(),
    
    // 🚧 Geofencing
    val cuadranteAsignadoId: String? = null,
    val estaFueraDeZona: Boolean = false,
    
    // 🚗 Telemetría Fleet Management
    val frenadasBruscasTotales: Int = 0,
    val velocidadMaximaRegistrada: Double = 0.0
)

