package com.chaclacayo.patrullaje.data.repository

import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.data.remote.DespachoRouteState
import com.chaclacayo.patrullaje.data.remote.FirestoreService
import com.chaclacayo.patrullaje.data.remote.UnitPositionSample
import com.chaclacayo.patrullaje.data.model.Emergencia
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withTimeout

class PatrullajeRepository(
    private val authService: AuthService,
    private val firestoreService: FirestoreService
) {
    fun currentUid(): String? = authService.getLoggedUid()

    fun observeEmergencia(emergenciaId: String): Flow<Emergencia?> =
        firestoreService.observeEmergencia(emergenciaId)

    fun observeMyPosition(uid: String): Flow<UnitPositionSample> =
        firestoreService.observePatrulleroPosition(uid)

    fun observeDespachoRoute(emergenciaId: String): Flow<DespachoRouteState> =
        firestoreService.observeDespachoRoute(emergenciaId)

    suspend fun cambiarDisponibilidad(estado: String, motivo: String): String? =
        firestoreService.actualizarDisponibilidad(estado, motivo)

    suspend fun confirmarLlegada(emergenciaId: String) {
        withTimeout(15_000L) {
            firestoreService.confirmarLlegadaUnidad(emergenciaId)
        }
    }

    suspend fun cerrarSesionOperativa() {
        val uid = authService.getLoggedUid()
        try {
            if (uid != null) {
                withTimeout(10_000L) {
                    runCatching {
                        firestoreService.actualizarDisponibilidad("FUERA_DE_SERVICIO", "CIERRE_DE_SESION")
                    }
                    runCatching {
                        firestoreService.clearFcmToken(uid)
                    }
                }
            }
        } catch (ce: CancellationException) {
            throw ce
        } catch (_: Exception) {
            // Siempre completar el cierre de sesión local aunque no haya red
        } finally {
            authService.logout()
        }
    }
}
