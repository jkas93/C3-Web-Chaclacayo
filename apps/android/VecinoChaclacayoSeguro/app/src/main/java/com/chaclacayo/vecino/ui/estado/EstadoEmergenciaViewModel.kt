package com.chaclacayo.vecino.ui.estado

import android.os.Handler
import android.os.Looper
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.c3.core.map.PolylineDecoder
import com.chaclacayo.c3.core.model.EstadoEmergencia
import com.google.android.gms.maps.model.LatLng
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class EstadoEmergenciaUiState(
    val estado: String = "PENDIENTE",
    val patrullaId: String? = null,
    val tieneAudio: Boolean = false,
    val etaMinutos: Int? = null,
    val tipo: String = "SOS",
    val esCoaccion: Boolean = false,
    val emergenciaLat: Double? = null,
    val emergenciaLng: Double? = null,
    val patrullaLat: Double? = null,
    val patrullaLng: Double? = null,
    val distanciaMts: Float? = null,
    val progresoPct: Int? = null,
    val rutaDisponible: Boolean = false,
    val routePoints: List<LatLng> = emptyList(),
    val positionTime: Long = 0L,
    val positionUnit: String? = null,
    val heading: Float? = null,
    val connected: Boolean = false,
    val trackingDenied: Boolean = false,
    val serverOffset: Long = 0L,
    val clockNow: Long = System.currentTimeMillis(),
    val patrullaNombre: String? = null,
    val patrullaPlaca: String? = null,
    val patrullaTelefono: String? = null
) {
    val activeTracking: Boolean get() = !EstadoEmergencia.isTerminal(estado)
    val positionAge: Long get() = clockNow + serverOffset - positionTime
    val positionFresh: Boolean
        get() = connected && !trackingDenied && positionTime > 0 &&
            positionAge in -5_000L..20_000L &&
            positionUnit == patrullaId && activeTracking
}

@HiltViewModel
class EstadoEmergenciaViewModel @Inject constructor(
    private val firestore: FirebaseFirestore
) : ViewModel() {

    private val database = FirebaseDatabase.getInstance()
    private val _uiState = MutableStateFlow(EstadoEmergenciaUiState())
    val uiState: StateFlow<EstadoEmergenciaUiState> = _uiState.asStateFlow()

    private var boundEmergenciaId: String? = null
    private var emergenciaListener: ListenerRegistration? = null
    private var dispatchRef: com.google.firebase.database.DatabaseReference? = null
    private var dispatchListener: ValueEventListener? = null
    private val retryHandler = Handler(Looper.getMainLooper())
    private var retryRunnable: Runnable? = null

    private val connectionRef = database.getReference(".info/connected")
    private val offsetRef = database.getReference(".info/serverTimeOffset")

    private val connectionListener = object : ValueEventListener {
        override fun onDataChange(snapshot: DataSnapshot) {
            _uiState.value = _uiState.value.copy(connected = snapshot.getValue(Boolean::class.java) == true)
        }
        override fun onCancelled(error: DatabaseError) {
            _uiState.value = _uiState.value.copy(connected = false)
        }
    }

    private val offsetListener = object : ValueEventListener {
        override fun onDataChange(snapshot: DataSnapshot) {
            _uiState.value = _uiState.value.copy(serverOffset = snapshot.getValue(Long::class.java) ?: 0L)
        }
        override fun onCancelled(error: DatabaseError) = Unit
    }

    init {
        connectionRef.addValueEventListener(connectionListener)
        offsetRef.addValueEventListener(offsetListener)
        viewModelScope.launch {
            while (true) {
                delay(1_000)
                _uiState.value = _uiState.value.copy(clockNow = System.currentTimeMillis())
            }
        }
    }

    fun bind(emergenciaId: String) {
        if (boundEmergenciaId == emergenciaId) return
        boundEmergenciaId = emergenciaId
        clearEmergenciaSubscriptions()
        _uiState.value = EstadoEmergenciaUiState(
            connected = _uiState.value.connected,
            serverOffset = _uiState.value.serverOffset,
            clockNow = System.currentTimeMillis()
        )

        emergenciaListener = firestore.collection("emergencias")
            .document(emergenciaId)
            .addSnapshotListener { snapshot, _ ->
                if (snapshot != null && snapshot.exists()) {
                    val nuevoEstado = snapshot.getString("estado") ?: "PENDIENTE"
                    val unidadAsignada = snapshot.get("unidadAsignada") as? Map<*, *>
                    val prev = _uiState.value
                    _uiState.value = prev.copy(
                        estado = nuevoEstado,
                        patrullaId = snapshot.getString("patrullaAsignadaId"),
                        tieneAudio = snapshot.get("audioUrl") != null,
                        etaMinutos = snapshot.getLong("etaMinutos")?.toInt() ?: prev.etaMinutos,
                        tipo = snapshot.getString("tipo") ?: "SOS",
                        esCoaccion = snapshot.getBoolean("esCoaccion") == true || nuevoEstado == "COACCION",
                        patrullaNombre = unidadAsignada?.get("nombre") as? String,
                        patrullaPlaca = unidadAsignada?.get("placa") as? String,
                        patrullaTelefono = unidadAsignada?.get("telefono") as? String,
                        emergenciaLat = snapshot.getDouble("latitud") ?: prev.emergenciaLat,
                        emergenciaLng = snapshot.getDouble("longitud") ?: prev.emergenciaLng
                    )

                    if (!EstadoEmergencia.isTerminal(nuevoEstado)) {
                        ensureDispatchSubscription(emergenciaId)
                    } else {
                        clearDispatchSubscription()
                    }
                }
            }

        ensureDispatchSubscription(emergenciaId)
    }

    private fun ensureDispatchSubscription(emergenciaId: String) {
        if (dispatchListener != null) return
        val ref = database.getReference("tracking/despachos").child(emergenciaId)
        dispatchRef = ref
        var retryAttempts = 0
        lateinit var listener: ValueEventListener
        val retry = Runnable {
            dispatchListener?.let { ref.addValueEventListener(it) }
        }
        retryRunnable = retry

        listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                retryAttempts = 0
                val prev = _uiState.value
                if (!snapshot.exists()) {
                    _uiState.value = prev.copy(
                        trackingDenied = false,
                        positionTime = 0L,
                        positionUnit = null,
                        patrullaLat = null,
                        patrullaLng = null,
                        distanciaMts = null,
                        progresoPct = null,
                        rutaDisponible = false,
                        routePoints = emptyList()
                    )
                    return
                }

                val live = snapshot.child("posicion")
                val unit = snapshot.child("patrullaId").getValue(String::class.java)
                val time = live.child("timestamp").getValue(Long::class.java)
                    ?: snapshot.child("ubicacionPatrullaEnMs").getValue(Long::class.java) ?: 0L
                val acceptPos = unit != prev.positionUnit || time >= prev.positionTime
                val encoded = snapshot.child("polyline").getValue(String::class.java).orEmpty()

                _uiState.value = prev.copy(
                    trackingDenied = false,
                    positionTime = if (acceptPos) time else prev.positionTime,
                    positionUnit = if (acceptPos) unit else prev.positionUnit,
                    heading = if (acceptPos) live.child("rumbo").getValue(Double::class.java)?.toFloat() else prev.heading,
                    patrullaLat = if (acceptPos) {
                        live.child("latitud").getValue(Double::class.java)
                            ?: snapshot.child("patrullaLatitud").getValue(Double::class.java)
                    } else prev.patrullaLat,
                    patrullaLng = if (acceptPos) {
                        live.child("longitud").getValue(Double::class.java)
                            ?: snapshot.child("patrullaLongitud").getValue(Double::class.java)
                    } else prev.patrullaLng,
                    emergenciaLat = snapshot.child("destinoLatitud").getValue(Double::class.java) ?: prev.emergenciaLat,
                    emergenciaLng = snapshot.child("destinoLongitud").getValue(Double::class.java) ?: prev.emergenciaLng,
                    distanciaMts = snapshot.child("distanciaMetros").getValue(Long::class.java)?.toFloat(),
                    etaMinutos = snapshot.child("etaMinutos").getValue(Long::class.java)?.toInt() ?: prev.etaMinutos,
                    progresoPct = snapshot.child("progresoPct").getValue(Long::class.java)?.toInt(),
                    rutaDisponible = snapshot.child("rutaDisponible").getValue(Boolean::class.java) == true,
                    routePoints = if (encoded.isNotBlank()) PolylineDecoder.decode(encoded) else emptyList()
                )
            }

            override fun onCancelled(error: DatabaseError) {
                _uiState.value = _uiState.value.copy(
                    trackingDenied = true,
                    rutaDisponible = false,
                    routePoints = emptyList()
                )
                retryAttempts += 1
                retryHandler.postDelayed(retry, (retryAttempts * 2_000L).coerceAtMost(30_000L))
            }
        }
        dispatchListener = listener
        ref.addValueEventListener(listener)
    }

    private fun clearDispatchSubscription() {
        retryRunnable?.let { retryHandler.removeCallbacks(it) }
        retryRunnable = null
        dispatchListener?.let { dispatchRef?.removeEventListener(it) }
        dispatchListener = null
        dispatchRef = null
    }

    private fun clearEmergenciaSubscriptions() {
        emergenciaListener?.remove()
        emergenciaListener = null
        clearDispatchSubscription()
    }

    override fun onCleared() {
        super.onCleared()
        clearEmergenciaSubscriptions()
        connectionRef.removeEventListener(connectionListener)
        offsetRef.removeEventListener(offsetListener)
    }
}
