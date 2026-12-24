package com.chaclacayo.c3.core.model

enum class EstadoEmergencia {
    PENDIENTE,
    PENDIENTE_SIN_UNIDAD,
    DESPACHADA,
    EN_SITIO,
    RESUELTA,
    COACCION,
    CANCELADA,
    ESCALADA;

    fun isTerminal(): Boolean = this == RESUELTA || this == CANCELADA

    fun isActive(): Boolean = !isTerminal()

    fun requiresUnit(): Boolean =
        this == PENDIENTE || this == PENDIENTE_SIN_UNIDAD || this == COACCION

    companion object {
        fun isTerminal(raw: String?): Boolean =
            raw == RESUELTA.name || raw == CANCELADA.name
    }
}
