package com.chaclacayo.vecino.data.repository

import com.chaclacayo.vecino.data.local.EmergenciaDao
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.data.remote.FirestoreService
import kotlinx.coroutines.flow.Flow

class EmergenciaRepository(
    private val emergenciaDao: EmergenciaDao,
    private val firestoreService: FirestoreService
) {
    fun getLocalEmergencias(): Flow<List<Emergencia>> {
        return emergenciaDao.getAllEmergencias()
    }

    suspend fun hasPendingOutbox(): Boolean = emergenciaDao.hasPendingOutbox()

    suspend fun createEmergencia(emergencia: Emergencia): String? {
        // Guardar localmente primero (offline-first)
        emergenciaDao.insertEmergencia(emergencia)

        // Intentar sincronizar con backend y usar el UUID generado por el servidor
        val serverEmergenciaId = firestoreService.createEmergencia(emergencia)
        if (!serverEmergenciaId.isNullOrBlank()) {
            // ✅ Éxito: eliminar el borrador local para evitar re-sincronización duplicada
            emergenciaDao.deleteById(emergencia.id)
            return serverEmergenciaId
        }
        // Si falló, queda en Room → SyncWorker la reintentará
        return null
    }

    fun observeEmergenciaActiva(vecinoId: String): Flow<Emergencia?> =
        firestoreService.observeEmergenciaActivaNoCoaccion(vecinoId)

    suspend fun getHistorialVisiblesRemoto(vecinoId: String): List<Emergencia> {
        return firestoreService.getEmergenciasByVecino(vecinoId)
            .filter { !it.esCoaccion && it.estado != "COACCION" }
            .sortedByDescending { it.timestampMs }
    }

    suspend fun syncHistorialFromRemote(vecinoId: String) {
        val remoteEmergencias = firestoreService.getEmergenciasByVecino(vecinoId)
        remoteEmergencias
            .filter { !it.esCoaccion && (it.estado == "RESUELTA" || it.estado == "CANCELADA") }
            .forEach { emergencia ->
            emergenciaDao.insertEmergencia(emergencia)
        }
    }
}
