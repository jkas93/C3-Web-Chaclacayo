package com.chaclacayo.patrullaje

import android.Manifest
import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import androidx.activity.result.IntentSenderRequest
import com.google.android.gms.common.api.ResolvableApiException
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.LocationSettingsRequest
import com.google.android.gms.location.Priority
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.service.LocationTelemetryService
import com.chaclacayo.patrullaje.ui.navigation.AppNavigation
import com.chaclacayo.patrullaje.ui.theme.ThemePatrullaje
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject
    lateinit var authService: AuthService

    private var pendingEmergenciaId by mutableStateOf<String?>(null)
    private var locationReady by mutableStateOf(false)
    private var alertsReady by mutableStateOf(true)
    private var batteryReady by mutableStateOf(true)
    private var checkingLocation = false
    private var resolvingLocation = false
    private var promptedThisVisit = false
    private var signedIn by mutableStateOf(false)
    private var stoppingDuty by mutableStateOf(false)
    private var gpsGateMessage by mutableStateOf<String?>(null)
    private val firebaseAuth = com.google.firebase.auth.FirebaseAuth.getInstance()
    private val authListener = com.google.firebase.auth.FirebaseAuth.AuthStateListener {
        signedIn = it.currentUser != null
        if (signedIn) checkLocationSettings(true)
    }
    private val gpsReceiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(context: android.content.Context?, intent: Intent?) {
            locationReady = com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this@MainActivity)
            checkLocationSettings(lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED))
        }
    }
    private val locationResolution = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult()
    ) {
        resolvingLocation = false
        promptedThisVisit = true
        checkLocationSettings(false)
    }

    private val backgroundLocationLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val fineLocation = permissions[Manifest.permission.ACCESS_FINE_LOCATION] ?: false
        if (fineLocation) {
            checkLocationSettings(true)
            offerBackgroundLocationIfNeeded()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pendingEmergenciaId = intent?.getStringExtra(EXTRA_EMERGENCIA_ID)
        
        requestPermissions()
        firebaseAuth.addAuthStateListener(authListener)
        ContextCompat.registerReceiver(this, gpsReceiver,
            android.content.IntentFilter(android.location.LocationManager.PROVIDERS_CHANGED_ACTION), ContextCompat.RECEIVER_NOT_EXPORTED)

        setContent {
            ThemePatrullaje {
              Column {
                if (!locationReady) {
                    TextButton(onClick = {
                        if (hasPreciseLocation()) checkLocationSettings(true)
                        else if (shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION)) requestPermissions()
                        else startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                    }) {
                        Text("Activa la ubicación precisa para transmitir tu posición · Configurar")
                    }
                }
                if (locationReady && (!alertsReady || !batteryReady)) {
                    TextButton(onClick = {
                        if (!alertsReady) checkFullScreenIntentPermission()
                        else requestBatteryOptimizationExemption()
                    }) {
                        Text(if (!alertsReady) "Configurar alertas en pantalla completa" else "Configurar batería para recibir alertas en segundo plano")
                    }
                }
                if (signedIn && !locationReady) {
                    Text("GPS obligatorio para operar. Activa la ubicación precisa con el botón Configurar. No se puede iniciar patrullaje sin ubicación.")
                    TextButton(enabled = !stoppingDuty, onClick = {
                        android.app.AlertDialog.Builder(this@MainActivity)
                            .setTitle("Salir de servicio")
                            .setMessage("La unidad quedará fuera de servicio. Si tiene una emergencia asignada, volverá a la cola de atención de la central.")
                            .setNegativeButton("Cancelar", null)
                            .setPositiveButton("Confirmar salida") { _, _ ->
                                stoppingDuty = true
                                lifecycleScope.launch {
                                    try {
                                        kotlinx.coroutines.withTimeout(12_000L) {
                                            com.google.firebase.functions.FirebaseFunctions.getInstance()
                                                .getHttpsCallable("actualizarDisponibilidadUnidad")
                                                .withTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
                                                .call(mapOf("estado" to "FUERA_DE_SERVICIO", "motivo" to "SALIDA_MANUAL_GPS_APAGADO")).await()
                                        }
                                        gpsGateMessage = "Salida de servicio confirmada."
                                    } catch (e: kotlinx.coroutines.TimeoutCancellationException) {
                                        gpsGateMessage = "Sin confirmación. Revisa conexión y consulta el estado con la central."
                                    } catch (e: kotlinx.coroutines.CancellationException) { throw e
                                    } catch (_: Exception) {
                                        gpsGateMessage = "No se confirmó la salida. Revisa conexión y vuelve a intentar."
                                    } finally { stoppingDuty = false }
                                }
                            }.show()
                    }) { Text(if (stoppingDuty) "Confirmando salida…" else "Salir de servicio") }
                    gpsGateMessage?.let { Text(it) }
                } else AppNavigation(
                    authService = authService,
                    pendingEmergenciaId = pendingEmergenciaId,
                    onEmergencyConsumed = { pendingEmergenciaId = null }
                )
              }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        if (!resolvingLocation) promptedThisVisit = false
    }

    override fun onResume() {
        super.onResume()
        alertsReady = Build.VERSION.SDK_INT < 34 || getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
        batteryReady = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)
        checkLocationSettings(!promptedThisVisit)
    }

    private fun hasPreciseLocation() = ContextCompat.checkSelfPermission(
        this, Manifest.permission.ACCESS_FINE_LOCATION
    ) == PackageManager.PERMISSION_GRANTED

    override fun onDestroy() {
        firebaseAuth.removeAuthStateListener(authListener)
        unregisterReceiver(gpsReceiver)
        super.onDestroy()
    }

    private fun checkLocationSettings(offerResolution: Boolean) {
        if (checkingLocation || resolvingLocation) return
        if (!hasPreciseLocation()) { locationReady = false; return }
        checkingLocation = true
        val request = LocationSettingsRequest.Builder()
            .addLocationRequest(LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 2_000L).build())
            .setAlwaysShow(true).build()
        LocationServices.getSettingsClient(this).checkLocationSettings(request)
            .addOnSuccessListener {
                checkingLocation = false
                locationReady = com.chaclacayo.patrullaje.domain.GpsRequirement.isReady(this)
                authService.getLoggedUid()?.let { uid ->
                    com.google.firebase.firestore.FirebaseFirestore.getInstance()
                        .collection("patrulleros").document(uid).get().addOnSuccessListener { unit ->
                            if (unit.getString("estado") in listOf("DISPONIBLE", "EN_SERVICIO")
                                && authService.getLoggedUid() == uid && locationReady
                                && lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED)) {
                                startTelemetryService()
                            }
                        }
                }
            }
            .addOnFailureListener { error ->
                checkingLocation = false
                locationReady = false
                if (offerResolution && !isFinishing) {
                    promptedThisVisit = true
                    if (error is ResolvableApiException) {
                        resolvingLocation = true
                        locationResolution.launch(IntentSenderRequest.Builder(error.resolution).build())
                    } else {
                        android.app.AlertDialog.Builder(this)
                            .setTitle("Activar ubicación")
                            .setMessage("Patrullaje necesita ubicación precisa para que la central y el vecino vean tu avance.")
                            .setPositiveButton("Configurar") { _, _ -> startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)) }
                            .setNegativeButton("Ahora no", null).show()
                    }
                }
            }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        pendingEmergenciaId = intent.getStringExtra(EXTRA_EMERGENCIA_ID)
    }

    private fun offerBackgroundLocationIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && ContextCompat.checkSelfPermission(
                this, Manifest.permission.ACCESS_BACKGROUND_LOCATION
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            android.app.AlertDialog.Builder(this)
                .setTitle("Ubicación en segundo plano")
                .setMessage("Para transmitir telemetría continua durante el turno con la pantalla bloqueada, selecciona “Permitir todo el tiempo”.")
                .setPositiveButton("Configurar") { _, _ ->
                    backgroundLocationLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                }
                .setNegativeButton("Después", null)
                .show()
        }
    }

    private fun requestPermissions() {
        val perms = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        permissionLauncher.launch(perms.toTypedArray())
    }

    private fun startTelemetryService() {
        val intent = Intent(this, LocationTelemetryService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent)
        } else {
            startService(intent)
        }
    }

    companion object {
        const val EXTRA_EMERGENCIA_ID = "EMERGENCIA_ID"
    }

    /**
     * T9: Verificar permiso USE_FULL_SCREEN_INTENT en API 34+.
     * Si está denegado, redirige a la pantalla de configuración del sistema.
     */
    private fun checkFullScreenIntentPermission() {
        if (Build.VERSION.SDK_INT >= 34) {
            val notifManager = getSystemService(NotificationManager::class.java)
            if (!notifManager.canUseFullScreenIntent()) {
                try {
                    val intent = Intent(
                        Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                        Uri.parse("package:$packageName")
                    )
                    startActivity(intent)
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
        }
    }

    /**
     * Solicitar exención de optimización de batería.
     * Crítico para Vivo/Xiaomi/OPPO que matan servicios en background agresivamente.
     * Sin esta exención, AlarmService puede no iniciarse cuando llega un FCM.
     */
    @Suppress("BatteryLife")
    private fun requestBatteryOptimizationExemption() {
        val pm = getSystemService(PowerManager::class.java)
        if (!pm.isIgnoringBatteryOptimizations(packageName)) {
            try {
                val intent = Intent(
                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:$packageName")
                )
                startActivity(intent)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }
}
