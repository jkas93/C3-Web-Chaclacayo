package com.chaclacayo.vecino.service

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import android.content.pm.ServiceInfo
import com.google.android.gms.location.*
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ServerValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration

import android.os.HandlerThread

class LocationTrackingService : Service() {

    private lateinit var fusedLocationClient: FusedLocationProviderClient
    private lateinit var locationCallback: LocationCallback
    private val database = FirebaseDatabase.getInstance()
    private val CHANNEL_ID = "LocationTrackingChannel"
    private var emergenciaId: String? = null
    private var emergenciaListener: ListenerRegistration? = null
    // FIX: Use background HandlerThread instead of main looper
    private val handlerThread = HandlerThread("LocationThread").apply { start() }

    // M14: Temporizador para detener el servicio automáticamente (2 horas)
    private val MAX_TRACKING_DURATION_MS = 2 * 60 * 60 * 1000L
    private val stopHandler = android.os.Handler(Looper.getMainLooper())
    private val stopRunnable = Runnable { stopSelf() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        emergenciaId = intent?.getStringExtra("EMERGENCIA_ID")
        if (emergenciaId == null) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(2, createNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        } else {
            startForeground(2, createNotification())
        }
        startLocationUpdates()
        observeEmergencyState(emergenciaId!!)

        // M14: Programar parada automática
        stopHandler.postDelayed(stopRunnable, MAX_TRACKING_DURATION_MS)

        return START_STICKY
    }

    private fun observeEmergencyState(id: String) {
        emergenciaListener?.remove()
        emergenciaListener = FirebaseFirestore.getInstance()
            .collection("emergencias")
            .document(id)
            .addSnapshotListener { snapshot, _ ->
                val estado = snapshot?.getString("estado")
                if (snapshot == null || !snapshot.exists()
                    || estado == "RESUELTA" || estado == "CANCELADA") {
                    stopSelf()
                }
            }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val serviceChannel = NotificationChannel(
                CHANNEL_ID,
                "Asistencia activa",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(serviceChannel)
        }
    }

    private fun createNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Vecino Seguro")
            .setContentText("Servicio de asistencia activo")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .build()
    }

    @SuppressLint("MissingPermission")
    private fun startLocationUpdates() {
        val locationRequest = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 15000)
            .setMinUpdateIntervalMillis(10000)
            .build()

        locationCallback = object : LocationCallback() {
            override fun onLocationResult(locationResult: LocationResult) {
                locationResult.lastLocation?.let { location ->
                    updateLocationInDatabase(location.latitude, location.longitude)
                }
            }
        }

        // FIX: Use background thread looper instead of main thread
        fusedLocationClient.requestLocationUpdates(
            locationRequest,
            locationCallback,
            handlerThread.looper
        )
    }

    private fun updateLocationInDatabase(lat: Double, lng: Double) {
        val vecinoId = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid ?: return
        emergenciaId?.let { id ->
            database.getReference("tracking/emergencias").child(id)
                .setValue(
                    mapOf(
                        "latitud" to lat,
                        "longitud" to lng,
                        "vecinoId" to vecinoId,
                        "ultimaActualizacion" to ServerValue.TIMESTAMP
                    )
                )
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        // M14: Limpiar handler de parada
        stopHandler.removeCallbacks(stopRunnable)
        emergenciaListener?.remove()
        emergenciaListener = null
        if (::locationCallback.isInitialized) {
            fusedLocationClient.removeLocationUpdates(locationCallback)
        }
        // FIX: Quit the background handler thread
        handlerThread.quitSafely()
    }
}
