package com.chaclacayo.patrullaje.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.location.Location
import android.os.Build
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import com.chaclacayo.patrullaje.R
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.google.android.gms.location.*
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FieldValue
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.*
import javax.inject.Inject
import android.os.SystemClock
import kotlinx.coroutines.tasks.await
import com.google.firebase.database.ServerValue
import kotlinx.coroutines.channels.Channel

@AndroidEntryPoint
class LocationTelemetryService : Service() {

    @Inject lateinit var authService: AuthService
    @Inject lateinit var db: FirebaseFirestore
    private val database = com.google.firebase.database.FirebaseDatabase.getInstance()

    private lateinit var fusedLocationClient: FusedLocationProviderClient
    private lateinit var locationCallback: LocationCallback
    private val serviceScope = CoroutineScope(Dispatchers.Main.immediate + SupervisorJob())
    private val pendingPositions = Channel<Pair<String, Map<String, Any>>>(Channel.CONFLATED)
    private var unitActive = false
    private var gpsLost = false
    private var gpsReceiverRegistered = false
    private val gpsReceiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) { refreshGpsStatus() }
    }
    private fun refreshGpsStatus() {
        val ready = com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this)
        if (!ready && !gpsLost) {
            authService.getLoggedUid()?.let { database.getReference("tracking/patrulleros").child(it).removeValue() }
        }
        gpsLost = !ready
        val manager = getSystemService(NotificationManager::class.java)
        if (gpsLost) {
            val intent = Intent(this, com.chaclacayo.patrullaje.MainActivity::class.java)
            val pending = android.app.PendingIntent.getActivity(this, 21, intent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE)
            manager.notify(21, NotificationCompat.Builder(this, "gps_required")
                .setSmallIcon(R.drawable.ic_notification).setContentTitle("GPS desactivado: activa la ubicación")
                .setContentText("No se transmite tu posición. Toca para volver a Patrullaje.")
                .setContentIntent(pending).setOngoing(true).setOnlyAlertOnce(true).build())
        } else manager.cancel(21)
        manager.notify(1, createNotification())
    }
    private var unitListener: com.google.firebase.firestore.ListenerRegistration? = null

    private var serverOffset = 0L
    private var lastFixNanos = 0L
    private val offsetListener = object : com.google.firebase.database.ValueEventListener {
        override fun onDataChange(snapshot: com.google.firebase.database.DataSnapshot) {
            serverOffset = snapshot.getValue(Long::class.java) ?: 0L
        }
        override fun onCancelled(error: com.google.firebase.database.DatabaseError) = Unit
    }

    // GPS Adaptativo: última posición enviada para calcular desplazamiento
    private var lastSentLat = 0.0
    private var lastSentLng = 0.0
    private var lastSentTime = 0L
    private var lastBearing = 0f
    private var requestingUpdates = false

    // Telemetría: Acelerómetro 3D con filtro pasa-altos de gravedad
    private lateinit var sensorManager: SensorManager
    private var accelerometer: Sensor? = null
    private val HARD_BRAKE_THRESHOLD = 9.81 * 0.55
    private val gravity = FloatArray(3)
    private var gravityInitialized = false
    private var lastSpeedMs = 0f
    private var lastBrakeTime = 0L

    private val sensorListener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent) {
            if (event.sensor.type == Sensor.TYPE_ACCELEROMETER) {
                if (!gravityInitialized) {
                    event.values.copyInto(gravity)
                    gravityInitialized = true
                    return
                }
                val alpha = 0.8f
                var linearSumSq = 0.0
                for (i in 0..2) {
                    gravity[i] = alpha * gravity[i] + (1f - alpha) * event.values[i]
                    val linear = event.values[i] - gravity[i]
                    linearSumSq += linear * linear
                }
                val linearMagnitude = kotlin.math.sqrt(linearSumSq)
                if (lastSpeedMs >= 5.0f && linearMagnitude > HARD_BRAKE_THRESHOLD) {
                    registrarFrenadaBrusca()
                }
            }
        }
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    private fun registrarFrenadaBrusca() {
        val now = System.currentTimeMillis()
        if (now - lastBrakeTime < 3000) return // Cooldown de 3s
        lastBrakeTime = now

        serviceScope.launch {
            while (isActive) {
                delay(12_000L)
                val staleMs = SystemClock.elapsedRealtime() - lastSentTime
                if (unitActive
                    && com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this@LocationTelemetryService)
                    && (lastSentTime == 0L || staleMs >= 15_000L)
                ) {
                    val cancellation = com.google.android.gms.tasks.CancellationTokenSource()
                    try {
                        val fresh = withTimeoutOrNull(6_000L) {
                            fusedLocationClient.getCurrentLocation(
                                Priority.PRIORITY_HIGH_ACCURACY,
                                cancellation.token
                            ).await()
                        }
                        if (fresh != null) processLocation(fresh)
                    } catch (ce: CancellationException) {
                        throw ce
                    } catch (ex: SecurityException) {
                        android.util.Log.w("LocationTelemetry", "Permiso de ubicación revocado en watchdog", ex)
                    } catch (_: Exception) {
                        // El próximo ciclo o callback reintentará sin bloquear el servicio.
                    } finally {
                        cancellation.cancel()
                    }
                }
            }
        }
        serviceScope.launch {
            val uid = authService.getLoggedUid() ?: return@launch
            try {
                db.collection("patrulleros").document(uid)
                    .update("frenadasBruscasTotales", FieldValue.increment(1))
                    .await()
            } catch (ce: CancellationException) {
                throw ce
            } catch (ex: Exception) {
                android.util.Log.w("LocationTelemetry", "No se pudo registrar frenada brusca", ex)
            }
        }
    }

    // Intervalo mínimo de envío según velocidad (ms)
    private fun getMinIntervalMs(speedKmh: Double): Long = when {
        speedKmh < 2.0  -> 10_000L
        else -> 2_000L
    }

    override fun onCreate() {
        super.onCreate()
        fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
        createNotificationChannel()
        startForeground(1, createNotification())
        androidx.core.content.ContextCompat.registerReceiver(this, gpsReceiver,
            android.content.IntentFilter(android.location.LocationManager.PROVIDERS_CHANGED_ACTION),
            androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED)
        gpsReceiverRegistered = true
        refreshGpsStatus()
        database.getReference(".info/serverTimeOffset").addValueEventListener(offsetListener)
        val uid = authService.getLoggedUid()
        if (uid == null) { stopSelf(); return }
        unitListener = db.collection("patrulleros").document(uid).addSnapshotListener { snapshot, _ ->
            if (snapshot != null) {
                unitActive = snapshot.getString("estado") in listOf("DISPONIBLE", "EN_SERVICIO")
                if (!unitActive) stopSelf()
            }
        }
        serviceScope.launch {
            while (isActive) {
                delay(12_000L)
                val staleMs = SystemClock.elapsedRealtime() - lastSentTime
                if (unitActive
                    && com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this@LocationTelemetryService)
                    && (lastSentTime == 0L || staleMs >= 15_000L)
                ) {
                    val cancellation = com.google.android.gms.tasks.CancellationTokenSource()
                    try {
                        val fresh = withTimeoutOrNull(6_000L) {
                            fusedLocationClient.getCurrentLocation(
                                Priority.PRIORITY_HIGH_ACCURACY,
                                cancellation.token
                            ).await()
                        }
                        if (fresh != null) processLocation(fresh)
                    } catch (ce: CancellationException) {
                        throw ce
                    } catch (ex: SecurityException) {
                        android.util.Log.w("LocationTelemetry", "Permiso de ubicación revocado en watchdog", ex)
                    } catch (_: Exception) {
                        // El próximo ciclo o callback reintentará sin bloquear el servicio.
                    } finally {
                        cancellation.cancel()
                    }
                }
            }
        }
        serviceScope.launch {
            for ((positionUid, payload) in pendingPositions) {
                if (authService.getLoggedUid() != positionUid || !unitActive
                    || !com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this@LocationTelemetryService)) continue
                try {
                    database.getReference("tracking/patrulleros").child(positionUid).setValue(payload).await()
                } catch (ex: CancellationException) { throw ex }
                catch (_: Exception) { /* Próxima lectura reintenta; nunca acumular un recorrido offline. */ }
            }
        }

        locationCallback = object : LocationCallback() {
            override fun onLocationResult(locationResult: LocationResult) {
                locationResult.lastLocation?.let { location ->
                    processLocation(location)
                }
            }
        }

        // Inicializar acelerómetro
        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        accelerometer?.let {
            sensorManager.registerListener(sensorListener, it, SensorManager.SENSOR_DELAY_NORMAL)
        }
    }

    private fun processLocation(location: Location) {
        if (!unitActive || !com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this)) return
        val ageMs = (SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos) / 1_000_000
        if (ageMs !in 0..20_000 || !location.hasAccuracy() || location.accuracy > 40f) return
        if (location.elapsedRealtimeNanos <= lastFixNanos) return
        lastFixNanos = location.elapsedRealtimeNanos
        // El suavizado visual se realiza en el mapa. Filtrar lat/lng con una
        // ganancia fija retrasaba el vehículo y recortaba las esquinas.
        val smoothLat = location.latitude
        val smoothLng = location.longitude

        // 3. GPS Adaptativo: calcular velocidad en km/h
        val speedMs = if (location.hasSpeed()) location.speed else 0f
        lastSpeedMs = speedMs
        val speedKmh = speedMs * 3.6
        val minInterval = getMinIntervalMs(speedKmh.toDouble())
        val now = SystemClock.elapsedRealtime()

        // 4. Calcular desplazamiento desde última posición enviada
        val distanceMoved = if (lastSentLat != 0.0) {
            val results = FloatArray(1)
            Location.distanceBetween(lastSentLat, lastSentLng, smoothLat, smoothLng, results)
            results[0].toDouble()
        } else 999.0 // Primera vez → siempre enviar

        // En movimiento: hasta cada 2 s; detenido: latido cada 10 s.
        val timeSinceLast = now - lastSentTime
        val isHeartbeat = timeSinceLast >= 10_000L
        val shouldSend = lastSentTime == 0L || (timeSinceLast >= minInterval && distanceMoved >= 2.0) || isHeartbeat

        if (!shouldSend) return

        // Coordenadas reales; la animación visual se encarga del suavizado.
        val uid = authService.getLoggedUid() ?: return
        lastSentLat = smoothLat
        lastSentLng = smoothLng
        lastSentTime = now
        if (location.hasBearing() && speedMs >= 1f) lastBearing = location.bearing
        val bearing = lastBearing
        val capturedAt = location.time + serverOffset

        pendingPositions.trySend(uid to mapOf(
                        "latitud"  to smoothLat,
                        "longitud" to smoothLng,
                        "velocidad" to speedKmh,
                        "rumbo" to bearing,
                        "precision" to location.accuracy,
                        "capturadaEnMs" to capturedAt,
                        "ultimaActualizacion" to ServerValue.TIMESTAMP
                    ))
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!::locationCallback.isInitialized) { stopSelf(); return START_NOT_STICKY }
        if (requestingUpdates) return START_STICKY
        // Intervalo base corto: dejamos que processLocation() filtre qué enviar
        val locationRequest = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 2_000L)
            .setMinUpdateDistanceMeters(0f) // Recibir todas las actualizaciones, filtrar manualmente
            .setMinUpdateIntervalMillis(1_000L)
            .setMaxUpdateDelayMillis(2_000L)
            .build()

        try {
            requestingUpdates = true
            // Intentar obtener la última ubicación conocida para enviar un dato rápido mientras esperamos al GPS
            fusedLocationClient.lastLocation.addOnSuccessListener { location ->
                if (location != null) {
                    processLocation(location)
                }
            }

            fusedLocationClient.requestLocationUpdates(
                locationRequest,
                locationCallback,
                Looper.getMainLooper()
            ).addOnFailureListener { requestingUpdates = false; stopSelf() }
        } catch (e: SecurityException) {
            requestingUpdates = false
            stopSelf()
        }

        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        if (gpsReceiverRegistered) unregisterReceiver(gpsReceiver)
        getSystemService(NotificationManager::class.java).cancel(21)
        if (::sensorManager.isInitialized) {
            sensorManager.unregisterListener(sensorListener)
        }
        if (::locationCallback.isInitialized) fusedLocationClient.removeLocationUpdates(locationCallback)
        unitListener?.remove()
        pendingPositions.close()
        database.getReference(".info/serverTimeOffset").removeEventListener(offsetListener)
        serviceScope.cancel()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                "telemetry_channel",
                "Telemetría de Patrullaje",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
            manager.createNotificationChannel(NotificationChannel("gps_required", "GPS obligatorio", NotificationManager.IMPORTANCE_HIGH))
        }
    }

    private fun createNotification() = NotificationCompat.Builder(this, "telemetry_channel")
        .setContentTitle("Patrullaje Activo — C3 Chaclacayo")
        .setContentText(if (gpsLost) "GPS apagado: transmisión suspendida" else "Servicio de ubicación activo; esperando posiciones GPS")
        .setSmallIcon(R.drawable.ic_notification)
        .setOngoing(true)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .build()
}
