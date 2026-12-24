package com.chaclacayo.patrullaje.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.domain.UnidadAvailabilityPolicy
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.google.android.gms.maps.model.LatLng
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import com.google.firebase.messaging.FirebaseMessaging
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import javax.inject.Inject

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val authService: AuthService,
    private val db: FirebaseFirestore,
    @dagger.hilt.android.qualifiers.ApplicationContext private val appContext: android.content.Context
) : ViewModel() {

    private val _estado = MutableStateFlow("FUERA_DE_SERVICIO")
    val estado: StateFlow<String> = _estado.asStateFlow()
    private val _cambiandoEstado = MutableStateFlow(false)
    val cambiandoEstado = _cambiandoEstado.asStateFlow()
    private val _errorEstado = MutableStateFlow<String?>(null)
    val errorEstado = _errorEstado.asStateFlow()
    private var estadoCargado = false

    // Tipo de servicio de la unidad (leído desde Firestore)
    private val _tipoServicio = MutableStateFlow("POLICIA")
    val tipoServicio: StateFlow<String> = _tipoServicio.asStateFlow()

    // Nombre de la unidad
    private val _nombreUnidad = MutableStateFlow("")
    val nombreUnidad: StateFlow<String> = _nombreUnidad.asStateFlow()

    // #9 FIX: Track active emergency ID for navigation to detail
    private val _emergenciaActivaId = MutableStateFlow<String?>(null)
    val emergenciaActivaId: StateFlow<String?> = _emergenciaActivaId.asStateFlow()

    // T7: Evento que se emite cuando se detecta una NUEVA emergencia asignada
    private val _nuevaEmergenciaEvent = MutableSharedFlow<String>()
    val nuevaEmergenciaEvent: SharedFlow<String> = _nuevaEmergenciaEvent.asSharedFlow()

    // P2: Evento para iniciar/detener telemetría
    private val _telemetriaEvent = MutableSharedFlow<Boolean>()
    val telemetriaEvent: SharedFlow<Boolean> = _telemetriaEvent.asSharedFlow()

    // Ubicación actual leída desde RTDB
    private val _ubicacion = MutableStateFlow<LatLng?>(null)
    val ubicacion: StateFlow<LatLng?> = _ubicacion.asStateFlow()

    private val uid = authService.getLoggedUid()
    private val rtdb = FirebaseDatabase.getInstance()

    // Store listener registrations for cleanup
    private var patrulleroListener: com.google.firebase.firestore.ListenerRegistration? = null
    private var emergenciaListener: com.google.firebase.firestore.ListenerRegistration? = null
    private var locationListener: ValueEventListener? = null

    init {
        uid?.let { id ->
            // El token puede seguir siendo válido aunque onNewToken no vuelva a
            // ejecutarse (por ejemplo, tras reinstalar conservando datos o volver
            // a abrir una sesión). Sincronizarlo al entrar a la operación evita
            // unidades "en servicio" que no pueden recibir despachos FCM.
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token ->
                    if (token.isNotBlank()) {
                        db.collection("patrulleros")
                            .document(id)
                            .update("tokenFCM", token)
                    }
                }
                .addOnFailureListener { exception ->
                    exception.printStackTrace()
                }

            // Listen to patrullero state
            patrulleroListener = db.collection("patrulleros").document(id).addSnapshotListener { snap, _ ->
                if (snap != null && snap.exists()) {
                    val nuevoEstado = snap.getString("estado") ?: "FUERA_DE_SERVICIO"
                    val estadoAnterior = _estado.value
                    _estado.value = nuevoEstado
                    estadoCargado = true
                    // Leer también tipoServicio y nombre desde el documento
                    _tipoServicio.value = snap.getString("tipoServicio") ?: "POLICIA"
                    _nombreUnidad.value = snap.getString("nombre") ?: ""

                    // P2: Detectar cambio de estado para telemetría
                    if (estadoAnterior != nuevoEstado) {
                        viewModelScope.launch {
                            when (nuevoEstado) {
                                "DISPONIBLE", "EN_SERVICIO" -> _telemetriaEvent.emit(true)
                                "FUERA_DE_SERVICIO" -> _telemetriaEvent.emit(false)
                            }
                        }
                    }
                }
            }
            // #9 FIX: Listen for assigned emergencies
            emergenciaListener = db.collection("emergencias")
                .whereEqualTo("patrullaAsignadaId", id)
                .addSnapshotListener { snapshot, _ ->
                    if (snapshot != null) {
                        val active = snapshot.documents.firstOrNull { doc ->
                            val estado = doc.getString("estado") ?: ""
                            estado in listOf("DESPACHADA", "EN_SITIO", "COACCION")
                        }
                        val newId = active?.id
                        val previousId = _emergenciaActivaId.value
                        _emergenciaActivaId.value = newId

                        // T7: Si aparece una emergencia que antes no existía → notificar UI
                        if (newId != null && newId != previousId) {
                            viewModelScope.launch {
                                _nuevaEmergenciaEvent.emit(newId)
                            }
                        }
                    }
                }

            // Escuchar ubicación en tiempo real de RTDB
            val locRef = rtdb.getReference("tracking/patrulleros").child(id)
            locationListener = object : ValueEventListener {
                override fun onDataChange(snapshot: DataSnapshot) {
                    val lat = snapshot.child("latitud").getValue(Double::class.java)
                    val lng = snapshot.child("longitud").getValue(Double::class.java)
                    if (lat != null && lng != null) {
                        _ubicacion.value = LatLng(lat, lng)
                    }
                }
                override fun onCancelled(error: DatabaseError) {}
            }
            locRef.addValueEventListener(locationListener!!)
        }
    }

    override fun onCleared() {
        super.onCleared()
        // FIX: Proper cleanup of snapshot listeners to prevent memory leaks
        patrulleroListener?.remove()
        emergenciaListener?.remove()
        uid?.let { id ->
            locationListener?.let { rtdb.getReference("tracking/patrulleros").child(id).removeEventListener(it) }
        }
    }

    fun cambiarEstado() {
        if (_cambiandoEstado.value) return
        if (!estadoCargado) { _errorEstado.value = "Esperando el estado de la unidad. Intenta nuevamente."; return }
        val nuevoEstado = UnidadAvailabilityPolicy.nextRequestedStatus(_estado.value)
        if (nuevoEstado == "DISPONIBLE" && !androidx.core.app.NotificationManagerCompat.from(appContext).areNotificationsEnabled()) {
            _errorEstado.value = "Activa las notificaciones de Patrullaje en Ajustes para recibir avisos de GPS y emergencias."
            return
        }
        if (nuevoEstado == "DISPONIBLE" && !com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(appContext)) {
            _errorEstado.value = "Activa el GPS y la ubicación precisa antes de iniciar patrullaje."
            return
        }
        uid?.let {
            _cambiandoEstado.value = true
            _errorEstado.value = null
            viewModelScope.launch {
                try {
                    kotlinx.coroutines.withTimeout(18_000L) {
                        if (nuevoEstado == "DISPONIBLE") {
                            val cancellation = com.google.android.gms.tasks.CancellationTokenSource()
                            val location = try {
                                kotlinx.coroutines.withTimeout(8_000L) {
                                    com.google.android.gms.location.LocationServices.getFusedLocationProviderClient(appContext)
                                        .getCurrentLocation(com.google.android.gms.location.Priority.PRIORITY_HIGH_ACCURACY, cancellation.token).await()
                                }
                            } catch (e: SecurityException) {
                                throw IllegalStateException("Se retiró el permiso de ubicación. Actívalo en Configurar permisos.", e)
                            } finally { cancellation.cancel() }
                            val age = location?.let { (android.os.SystemClock.elapsedRealtimeNanos() - it.elapsedRealtimeNanos) / 1_000_000 }
                            check(location != null && age != null && location.hasAccuracy() && UnidadAvailabilityPolicy.usableGpsSample(age, location.accuracy)) {
                                "Esperando GPS preciso. Busca cielo abierto y vuelve a intentar."
                            }
                            check(com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(appContext)) { "Activa nuevamente el GPS." }
                            // .info is maintained locally by the SDK, not a server GET path.
                            val offset = kotlinx.coroutines.suspendCancellableCoroutine<Long> { continuation ->
                                val reference = rtdb.getReference(".info/serverTimeOffset")
                                val listener = object : ValueEventListener {
                                    override fun onDataChange(snapshot: DataSnapshot) {
                                        reference.removeEventListener(this)
                                        if (continuation.isActive) continuation.resumeWith(Result.success(snapshot.getValue(Long::class.java) ?: 0L))
                                    }
                                    override fun onCancelled(error: DatabaseError) {
                                        reference.removeEventListener(this)
                                        if (continuation.isActive) continuation.resumeWith(Result.failure(error.toException()))
                                    }
                                }
                                reference.addValueEventListener(listener)
                                continuation.invokeOnCancellation { reference.removeEventListener(listener) }
                            }
                            rtdb.getReference("tracking/patrulleros").child(it).setValue(mapOf(
                                "latitud" to location.latitude, "longitud" to location.longitude,
                                "precision" to location.accuracy, "capturadaEnMs" to location.time + offset,
                                "ultimaActualizacion" to com.google.firebase.database.ServerValue.TIMESTAMP
                            )).await()
                        }
                        val response = FirebaseFunctions.getInstance().getHttpsCallable("actualizarDisponibilidadUnidad")
                            .withTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
                            .call(mapOf("estado" to nuevoEstado, "motivo" to UnidadAvailabilityPolicy.reasonFor(nuevoEstado))).await()
                        val confirmed = (response.data as? Map<*, *>)?.get("estado") as? String
                        if (confirmed != null && _estado.value != "EN_SERVICIO") _estado.value = confirmed
                    }
                } catch (e: kotlinx.coroutines.TimeoutCancellationException) {
                    _errorEstado.value = "Sin confirmación a tiempo. Comprueba GPS, conexión y estado antes de reintentar."
                } catch (e: kotlinx.coroutines.CancellationException) { throw e
                } catch (e: Exception) {
                    _errorEstado.value = e.message ?: "No se confirmó el cambio. Verifica conexión y vuelve a intentar."
                } finally { _cambiandoEstado.value = false }
            }
        }
    }

    fun logout(onNavigateOut: () -> Unit) {
        viewModelScope.launch {
            uid?.let {
                // Auditoría: Eliminar tokenFCM para evitar notificaciones fantasma
                val updates = mapOf<String, Any>(
                    "tokenFCM" to com.google.firebase.firestore.FieldValue.delete()
                )
                FirebaseFunctions.getInstance()
                    .getHttpsCallable("actualizarDisponibilidadUnidad")
                    .call(mapOf("estado" to "FUERA_DE_SERVICIO", "motivo" to "CIERRE_DE_SESION"))
                    .await()
                db.collection("patrulleros").document(it).update(updates).await()
            }
            authService.logout()
            onNavigateOut()
        }
    }
}
