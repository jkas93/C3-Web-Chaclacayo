package com.chaclacayo.c3.core.model

enum class PatrulleroEstado {
    DISPONIBLE,
    EN_SERVICIO,
    FUERA_DE_SERVICIO;

    companion object {
        fun isOperative(raw: String?): Boolean =
            raw == DISPONIBLE.name || raw == EN_SERVICIO.name
    }
}
