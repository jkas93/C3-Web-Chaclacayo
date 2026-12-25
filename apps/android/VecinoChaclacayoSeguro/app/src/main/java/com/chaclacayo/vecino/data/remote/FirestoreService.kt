package com.chaclacayo.vecino.data.remote

import com.chaclacayo.vecino.data.model.Emergencia
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

internal fun construirPayloadEmergencia(
    emergencia: Emergencia,
    deviceId: String
): Map<String, Any> = buildMap {
    put("deviceId", deviceId)
    put("ubicacionDisponible", emergencia.ubicacionDisponible)
    put("tipo", emergencia.tipo)
    put("coaccion", emergencia.esCoaccion || emergencia.estado == "COACCION")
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
    suspend fun createEmergencia(emergencia: Emergencia): String? {
        return try {
            // La creación pasa por backend para validar sesión, App Check, generar el UUID
            // y el estado inicial, y verificar el vínculo de dispositivo antes del despacho.
            val payload = construirPayloadEmergencia(
                emergencia,
                authService.getOrCreateDeviceId()
            )
            val result = functions.getHttpsCallable("crearEmergenciaVecino")
                .call(payload)
                .await()
            (result.data as? Map<*, *>)?.get("id") as? String
        } catch (e: Exception) {
            null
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

    fun observeEmergenciaActivaNoCoaccion(vecinoId: String): Flow<Emergencia?> = callbackFlow {
        val activos = setOf("PENDIENTE", "PENDIENTE_SIN_UNIDAD", "SIN_UNIDAD", "DESPACHADA", "EN_SITIO", "ESCALADA")
        val registration = firestore.collection("emergencias")
            .whereEqualTo("vecinoId", vecinoId)
            .addSnapshotListener { snapshot, error ->
                if (error != null || snapshot == null) return@addSnapshotListener
                val activa = snapshot.toObjects(Emergencia::class.java)
                    .filter { !it.esCoaccion && it.estado in activos }
                    .maxByOrNull { it.timestampMs }
                trySend(activa)
            }
        awaitClose { registration.remove() }
    }
}
