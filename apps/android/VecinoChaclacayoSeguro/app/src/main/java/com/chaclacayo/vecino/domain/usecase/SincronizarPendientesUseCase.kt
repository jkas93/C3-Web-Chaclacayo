package com.chaclacayo.vecino.domain.usecase

import com.chaclacayo.vecino.data.local.AppDatabase
import com.chaclacayo.vecino.data.remote.FirestoreService
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import javax.inject.Inject

/**
 * Sincroniza emergencias guardadas localmente (Room) cuando se recupera la conexión.
 * Recorre todas las emergencias en Room que tengan estado PENDIENTE y las sube a Firestore.
 */
class SincronizarPendientesUseCase @Inject constructor(
    private val db: AppDatabase,
    private val firestoreService: FirestoreService
) {

    suspend fun execute(): Boolean = withContext(Dispatchers.IO) {
        var huboFallo = false
        val pendientes = db.emergenciaDao().getPendingOutbox()
        for (emergencia in pendientes) {
            try {
                val serverEmergenciaId = firestoreService.createEmergencia(emergencia)
                if (!serverEmergenciaId.isNullOrBlank()) {
                    db.emergenciaDao().delete(emergencia)
                } else {
                    // Conservar alerta para el siguiente ciclo; nunca perder un SOS por falso OK.
                    huboFallo = true
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                e.printStackTrace()
                huboFallo = true
            }
        }
        !huboFallo
    }
}
