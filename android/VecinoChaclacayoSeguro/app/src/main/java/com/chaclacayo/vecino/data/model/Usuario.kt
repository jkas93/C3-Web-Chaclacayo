package com.chaclacayo.vecino.data.model

import androidx.annotation.Keep

@Keep
data class Usuario(
    val uid: String = "",
    val nombre: String = "",
    val dni: String = "",
    val telefono: String = "",
    val direccion: String = "",
    val correo: String = "",
    val fechaNacimiento: String = "",
    val contactoEmergenciaNombre: String = "",
    val contactoEmergenciaTelefono: String = "",
    val pinNormal: String = "",
    val pinCoaccion: String = "",
    val tokenFCM: String = "",
    val deviceId: String = "",          // UUID del dispositivo registrado
    val fotoUrl: String? = null,
    val creadoEnMs: Long = System.currentTimeMillis()
)

