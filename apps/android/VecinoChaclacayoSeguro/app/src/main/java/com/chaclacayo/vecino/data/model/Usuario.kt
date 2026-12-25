package com.chaclacayo.vecino.data.model

import androidx.annotation.Keep
import com.google.firebase.firestore.IgnoreExtraProperties

@Keep
@IgnoreExtraProperties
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
    val creadoEnMs: Long = System.currentTimeMillis(),
    val activo: Boolean = true,
    val debeCambiarClave: Boolean = false,
    val requiereProvisionAcceso: Boolean = false,
    val versionEsquema: Int = 2,
    val claveCambiadaEnMs: Long? = null,
    val claveCambiadaPor: String? = null,
    val dispositivoVinculadoEnMs: Long? = null,
    val dispositivoVinculadoPor: String? = null,
    val creadoPor: String? = null
)

