package com.chaclacayo.patrullaje.data.remote

import com.chaclacayo.patrullaje.data.model.Emergencia
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import java.util.concurrent.TimeUnit

data class DespachoRouteState(
    val destinoLat: Double? = null,
    val destinoLon: Double? = null,
    val etaMinutos: Int? = null,
    val rutaDisponible: Boolean = false,
    val encodedPolyline: String = ""
)

data class UnitPositionSample(
    val timestampMs: Long = 0L,
    val lat: Double? = null,
    val lng: Double? = null,
    val heading: Float? = null
)

class FirestoreService(
    private val firestore: FirebaseFirestore,
    private val database: FirebaseDatabase,
    private val functions: FirebaseFunctions
) {
    fun observeEmergencia(emergenciaId: String): Flow<Emergencia?> = callbackFlow {
        val registration = firestore.collection("emergencias")
            .document(emergenciaId)
            .addSnapshotListener { snap, error ->
                if (error != null) return@addSnapshotListener
                val model = if (snap != null && snap.exists()) {
                    snap.toObject(Emergencia::class.java)?.copy(id = snap.id)
                } else {
                    null
                }
                trySend(model)
            }
        awaitClose { registration.remove() }
    }

    fun observePatrulleroPosition(uid: String): Flow<UnitPositionSample> = callbackFlow {
        val ref = database.getReference("tracking/patrulleros").child(uid)
        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                val ts = snapshot.child("capturadaEnMs").getValue(Long::class.java)
                    ?: snapshot.child("ultimaActualizacion").getValue(Long::class.java) ?: 0L
                val sample = UnitPositionSample(
                    timestampMs = ts,
                    lat = snapshot.child("latitud").getValue(Double::class.java),
                    lng = snapshot.child("longitud").getValue(Double::class.java),
                    heading = snapshot.child("rumbo").getValue(Double::class.java)?.toFloat()
                )
                trySend(sample)
            }

            override fun onCancelled(error: DatabaseError) = Unit
        }
        ref.addValueEventListener(listener)
        awaitClose { ref.removeEventListener(listener) }
    }

    fun observeDespachoRoute(emergenciaId: String): Flow<DespachoRouteState> = callbackFlow {
        val ref = database.getReference("tracking/despachos").child(emergenciaId)
        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                trySend(
                    DespachoRouteState(
                        destinoLat = snapshot.child("destinoLatitud").getValue(Double::class.java),
                        destinoLon = snapshot.child("destinoLongitud").getValue(Double::class.java),
                        etaMinutos = snapshot.child("etaMinutos").getValue(Long::class.java)?.toInt(),
                        rutaDisponible = snapshot.child("rutaDisponible").getValue(Boolean::class.java) == true,
                        encodedPolyline = snapshot.child("polyline").getValue(String::class.java).orEmpty()
                    )
                )
            }

            override fun onCancelled(error: DatabaseError) {
                trySend(DespachoRouteState())
            }
        }
        ref.addValueEventListener(listener)
        awaitClose { ref.removeEventListener(listener) }
    }

    suspend fun actualizarDisponibilidad(estado: String, motivo: String): String? {
        val response = functions.getHttpsCallable("actualizarDisponibilidadUnidad")
            .withTimeout(10, TimeUnit.SECONDS)
            .call(mapOf("estado" to estado, "motivo" to motivo))
            .await()
        return (response.data as? Map<*, *>)?.get("estado") as? String
    }

    suspend fun confirmarLlegadaUnidad(emergenciaId: String) {
        functions.getHttpsCallable("confirmarLlegadaUnidad")
            .withTimeout(12, TimeUnit.SECONDS)
            .call(mapOf("emergenciaId" to emergenciaId))
            .await()
    }

    suspend fun clearFcmToken(uid: String) {
        firestore.collection("patrulleros")
            .document(uid)
            .update("tokenFCM", FieldValue.delete())
            .await()
    }
}
