package com.chaclacayo.vecino.data.remote

import com.chaclacayo.vecino.data.model.Emergencia
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import kotlinx.coroutines.tasks.await

internal fun construirPayloadEmergencia(
    emergencia: Emergencia,
    deviceId: String
): Map<String, Any> = buildMap {
    put("id", emergencia.id)
    put("deviceId", deviceId)
    put("ubicacionDisponible", emergencia.ubicacionDisponible)
    put("estado", emergencia.estado)
    put("tipo", emergencia.tipo)
    put("timestampMs", emergencia.timestampMs)
    if (emergencia.ubicacionDisponible) {
        put("latitud", emergencia.latitud)
        put("longitud", emergencia.longitud)
    }
}

class FirestoreService(
    private val firestore: FirebaseFirestore,
    private val functions: FirebaseFunctions,
    private val authService: AuthService
) {
    suspend fun createEmergencia(emergencia: Emergencia): Boolean {
        return try {
            // La creación pasa por backend para validar sesión, App Check y el
            // vínculo de dispositivo antes de activar el despacho automático.
            val payload = construirPayloadEmergencia(
                emergencia,
                authService.getOrCreateDeviceId()
            )
            functions.getHttpsCallable("crearEmergenciaVecino")
                .call(payload)
                .await()
            true
        } catch (e: Exception) {
            false
        }
    }

    suspend fun getEmergenciasByVecino(vecinoId: String): List<Emergencia> {
        return try {
            val snapshot = firestore.collection("emergencias")
                .whereEqualTo("vecinoId", vecinoId)
                .get()
                .await()
            snapshot.toObjects(Emergencia::class.java)
        } catch (e: Exception) {
            emptyList()
        }
    }
}
