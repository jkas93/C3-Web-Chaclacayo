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

    suspend fun createEmergencia(emergencia: Emergencia): Boolean {
        // Guardar localmente primero (offline-first)
        emergenciaDao.insertEmergencia(emergencia)
        
        // Intentar sincronizar con Firestore
        val success = firestoreService.createEmergencia(emergencia)
        if (success) {
            // ✅ Éxito: eliminar de Room para evitar re-sincronización duplicada
            // (SyncWorker solo debe reintentar las que FALLARON)
            emergenciaDao.deleteById(emergencia.id)
        }
        // Si falló, queda en Room → SyncWorker la reintentará
        return success
    }

    suspend fun syncHistorialFromRemote(vecinoId: String) {
        val remoteEmergencias = firestoreService.getEmergenciasByVecino(vecinoId)
        remoteEmergencias
            .filter { it.estado == "RESUELTA" || it.estado == "CANCELADA" }
            .forEach { emergencia ->
            emergenciaDao.insertEmergencia(emergencia)
        }
    }
}
