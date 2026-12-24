package com.chaclacayo.vecino.domain.usecase

import com.chaclacayo.vecino.data.local.AppDatabase
import com.chaclacayo.vecino.data.remote.FirestoreService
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
        try {
            var huboFallo = false
            val pendientes = db.emergenciaDao().getPendingOutbox()
            for (emergencia in pendientes) {
                try {
                    val sincronizada = firestoreService.createEmergencia(emergencia)
                    if (sincronizada) {
                        db.emergenciaDao().delete(emergencia)
                    } else {
                        // La llamada fallÃ³ sin lanzar excepciÃ³n: conservar la alerta para
                        // el siguiente ciclo. Un SOS nunca debe perderse por un falso OK.
                        huboFallo = true
                    }
                } catch (e: Exception) {
                    // If upload fails, keep in Room for next retry
                    e.printStackTrace()
                    huboFallo = true
                }
            }
            !huboFallo
        } catch (e: Throwable) {
            e.printStackTrace()
            false
        }
    }
}
