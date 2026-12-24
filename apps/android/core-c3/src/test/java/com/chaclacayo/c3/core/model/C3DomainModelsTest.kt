package com.chaclacayo.c3.core.model

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class C3DomainModelsTest {
    @Test
    fun `terminal states identify resolved and cancelled emergencies`() {
        assertTrue(EstadoEmergencia.RESUELTA.isTerminal())
        assertTrue(EstadoEmergencia.CANCELADA.isTerminal())
        assertTrue(EstadoEmergencia.isTerminal("RESUELTA"))
        assertTrue(EstadoEmergencia.isTerminal("CANCELADA"))

        assertFalse(EstadoEmergencia.PENDIENTE.isTerminal())
        assertFalse(EstadoEmergencia.DESPACHADA.isTerminal())
        assertFalse(EstadoEmergencia.COACCION.isTerminal())
        assertFalse(EstadoEmergencia.ESCALADA.isTerminal())
    }

    @Test
    fun `requiresUnit only holds before dispatch`() {
        assertTrue(EstadoEmergencia.PENDIENTE.requiresUnit())
        assertTrue(EstadoEmergencia.PENDIENTE_SIN_UNIDAD.requiresUnit())
        assertTrue(EstadoEmergencia.COACCION.requiresUnit())
        assertFalse(EstadoEmergencia.DESPACHADA.requiresUnit())
        assertFalse(EstadoEmergencia.EN_SITIO.requiresUnit())
    }

    @Test
    fun `patrullero operative status excludes FUERA_DE_SERVICIO`() {
        assertTrue(PatrulleroEstado.isOperative("DISPONIBLE"))
        assertTrue(PatrulleroEstado.isOperative("EN_SERVICIO"))
        assertFalse(PatrulleroEstado.isOperative("FUERA_DE_SERVICIO"))
        assertFalse(PatrulleroEstado.isOperative(null))
    }
}
