package com.chaclacayo.patrullaje

import android.Manifest
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.chaclacayo.c3.core.R as CoreR
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.service.LocationTelemetryService
import com.chaclacayo.patrullaje.ui.navigation.AppNavigation
import com.chaclacayo.patrullaje.ui.theme.AlertRedSoft
import com.chaclacayo.patrullaje.ui.theme.AlertRedText
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.theme.ThemePatrullaje
import com.chaclacayo.patrullaje.ui.theme.WarningAmberSoft
import com.chaclacayo.patrullaje.ui.theme.WarningText
import com.google.android.gms.common.api.ResolvableApiException
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.LocationSettingsRequest
import com.google.android.gms.location.Priority
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject
    lateinit var authService: AuthService

    private var pendingEmergenciaId by mutableStateOf<String?>(null)
    private var pendingEmergenciaCoaccion by mutableStateOf(false)
    private var locationReady by mutableStateOf(false)
    private var alertsReady by mutableStateOf(true)
    private var batteryReady by mutableStateOf(true)
    private var checkingLocation = false
    private var resolvingLocation = false
    private var promptedThisVisit = false
    private var signedIn by mutableStateOf(false)
    private var stoppingDuty by mutableStateOf(false)
    private var gpsGateMessage by mutableStateOf<String?>(null)
    private var showExitDutyDialog by mutableStateOf(false)
    private var showEnableGpsDialog by mutableStateOf(false)
    private var showBackgroundLocationDialog by mutableStateOf(false)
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
        pendingEmergenciaCoaccion = intent?.getBooleanExtra(EXTRA_COACCION, false) ?: false

        requestPermissions()
        firebaseAuth.addAuthStateListener(authListener)
        ContextCompat.registerReceiver(
            this,
            gpsReceiver,
            android.content.IntentFilter(android.location.LocationManager.PROVIDERS_CHANGED_ACTION),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        setContent {
            ThemePatrullaje {
                @OptIn(ExperimentalLayoutApi::class)
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(BgApp)
                ) {
                    val triggerLocationSetup = {
                        if (hasPreciseLocation()) checkLocationSettings(true)
                        else if (shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION)) requestPermissions()
                        else startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                    }
                    val bannerShown = !locationReady || !alertsReady || !batteryReady

                    if (bannerShown) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .statusBarsPadding()
                                .padding(horizontal = 16.dp, vertical = 6.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = WarningAmberSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(start = 14.dp, end = 8.dp, top = 6.dp, bottom = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = when {
                                            !locationReady -> "Ubicación precisa desactivada"
                                            !alertsReady -> "Activar alertas en pantalla completa"
                                            else -> "Optimización de batería restringe alertas"
                                        },
                                        color = WarningText,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.weight(1f).padding(end = 8.dp)
                                    )
                                    Surface(
                                        onClick = {
                                            if (!locationReady) triggerLocationSetup()
                                            else if (!alertsReady) checkFullScreenIntentPermission()
                                            else requestBatteryOptimizationExemption()
                                        },
                                        shape = C3Shapes.Pill,
                                        color = Color.White,
                                        shadowElevation = 2.dp
                                    ) {
                                        Text(
                                            text = "Configurar",
                                            color = BrandPrimary,
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (signedIn && !locationReady) {
                        Surface(color = BgApp, modifier = Modifier.fillMaxSize()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .navigationBarsPadding()
                                    .verticalScroll(rememberScrollState())
                                    .padding(horizontal = 22.dp, vertical = 20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(22.dp),
                                        color = BrandPrimary,
                                        shadowElevation = 10.dp
                                    ) {
                                        Box(
                                            modifier = Modifier.size(84.dp),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Image(
                                                painter = painterResource(id = CoreR.drawable.ic_c3_mark),
                                                contentDescription = null,
                                                modifier = Modifier.size(48.dp)
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(22.dp))
                                    Text(
                                        text = "GPS obligatorio para operar",
                                        style = MaterialTheme.typography.headlineMedium,
                                        color = TextPrimary,
                                        textAlign = TextAlign.Center
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    Text(
                                        text = "Activa la ubicación precisa para transmitir tu posición a Central C3 y habilitar el despacho de incidentes.",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = TextSecondary,
                                        textAlign = TextAlign.Center
                                    )
                                    Spacer(Modifier.height(22.dp))
                                    Surface(
                                        shape = C3Shapes.Card,
                                        color = SurfaceCard,
                                        border = BorderStroke(1.dp, BorderSubtle),
                                        shadowElevation = 3.dp,
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(16.dp),
                                            verticalArrangement = Arrangement.spacedBy(12.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Box(Modifier.size(9.dp).background(AlertRedText, CircleShape))
                                                Spacer(Modifier.width(10.dp))
                                                Text(
                                                    "Ubicación precisa",
                                                    color = TextPrimary,
                                                    fontSize = 13.5.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    modifier = Modifier.weight(1f)
                                                )
                                                Text(
                                                    "Inactiva",
                                                    color = AlertRedText,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                            HorizontalDivider(color = BorderSubtle)
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Box(Modifier.size(9.dp).background(SuccessGreen, CircleShape))
                                                Spacer(Modifier.width(10.dp))
                                                Text(
                                                    "Alertas prioritarias",
                                                    color = TextPrimary,
                                                    fontSize = 13.5.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    modifier = Modifier.weight(1f)
                                                )
                                                Text(
                                                    if (alertsReady && batteryReady) "Listo" else "Revisar",
                                                    color = if (alertsReady && batteryReady) SuccessGreen else WarningText,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                        }
                                    }
                                }

                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(top = 20.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Button(
                                        onClick = triggerLocationSetup,
                                        shape = C3Shapes.Pill,
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = BrandPrimary,
                                            contentColor = Color.White
                                        ),
                                        modifier = Modifier.fillMaxWidth().height(54.dp)
                                    ) {
                                        Text("Activar ubicación precisa", style = MaterialTheme.typography.labelLarge)
                                    }

                                    Button(
                                        enabled = !stoppingDuty,
                                        onClick = { showExitDutyDialog = true },
                                        shape = C3Shapes.Pill,
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = AlertRedSoft,
                                            contentColor = AlertRedText
                                        ),
                                        elevation = null,
                                        modifier = Modifier.fillMaxWidth().height(48.dp)
                                    ) {
                                        Text(
                                            if (stoppingDuty) "Confirmando salida…" else "Salir de servicio",
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 14.sp
                                        )
                                    }

                                    gpsGateMessage?.let {
                                        Spacer(Modifier.height(4.dp))
                                        Text(it, color = TextSecondary, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
                                    }
                                }
                            }
                        }
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                                .then(if (bannerShown) Modifier.consumeWindowInsets(WindowInsets.statusBars) else Modifier)
                        ) {
                            AppNavigation(
                                authService = authService,
                                pendingEmergenciaId = pendingEmergenciaId,
                                pendingEmergenciaCoaccion = pendingEmergenciaCoaccion,
                                onEmergencyConsumed = {
                                    pendingEmergenciaId = null
                                    pendingEmergenciaCoaccion = false
                                }
                            )
                        }
                    }

                    if (showExitDutyDialog) {
                        AlertDialog(
                            onDismissRequest = { showExitDutyDialog = false },
                            containerColor = SurfaceCard,
                            shape = C3Shapes.Panel,
                            titleContentColor = TextPrimary,
                            textContentColor = TextSecondary,
                            title = { Text("Salir de servicio", fontWeight = FontWeight.ExtraBold) },
                            text = { Text("La unidad quedará fuera de servicio. Si tiene una emergencia asignada, volverá a la cola de atención de la central.") },
                            dismissButton = {
                                TextButton(onClick = { showExitDutyDialog = false }) { Text("Cancelar", color = TextSecondary, fontWeight = FontWeight.Bold) }
                            },
                            confirmButton = {
                                TextButton(onClick = {
                                    showExitDutyDialog = false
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
                                        } catch (_: kotlinx.coroutines.TimeoutCancellationException) {
                                            gpsGateMessage = "Sin confirmación. Revisa conexión y consulta el estado con la central."
                                        } catch (e: kotlinx.coroutines.CancellationException) {
                                            throw e
                                        } catch (_: Exception) {
                                            gpsGateMessage = "No se confirmó la salida. Revisa conexión y vuelve a intentar."
                                        } finally {
                                            stoppingDuty = false
                                        }
                                    }
                                }) { Text("Confirmar salida", color = AlertRedText, fontWeight = FontWeight.Bold) }
                            }
                        )
                    }

                    if (showEnableGpsDialog) {
                        AlertDialog(
                            onDismissRequest = { showEnableGpsDialog = false },
                            containerColor = SurfaceCard,
                            shape = C3Shapes.Panel,
                            titleContentColor = TextPrimary,
                            textContentColor = TextSecondary,
                            title = { Text("Activar ubicación", fontWeight = FontWeight.ExtraBold) },
                            text = { Text("C3 Patrullaje necesita ubicación precisa para que la central y el vecino vean tu avance.") },
                            dismissButton = {
                                TextButton(onClick = { showEnableGpsDialog = false }) { Text("Ahora no", color = TextSecondary, fontWeight = FontWeight.Bold) }
                            },
                            confirmButton = {
                                TextButton(onClick = {
                                    showEnableGpsDialog = false
                                    startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))
                                }) { Text("Configurar", color = BrandPrimary, fontWeight = FontWeight.Bold) }
                            }
                        )
                    }

                    if (showBackgroundLocationDialog) {
                        AlertDialog(
                            onDismissRequest = { showBackgroundLocationDialog = false },
                            containerColor = SurfaceCard,
                            shape = C3Shapes.Panel,
                            titleContentColor = TextPrimary,
                            textContentColor = TextSecondary,
                            title = { Text("Ubicación en segundo plano", fontWeight = FontWeight.ExtraBold) },
                            text = { Text("Para transmitir telemetría continua durante el turno con la pantalla bloqueada, selecciona \"Permitir todo el tiempo\".") },
                            dismissButton = {
                                TextButton(onClick = { showBackgroundLocationDialog = false }) { Text("Después", color = TextSecondary, fontWeight = FontWeight.Bold) }
                            },
                            confirmButton = {
                                TextButton(onClick = {
                                    showBackgroundLocationDialog = false
                                    backgroundLocationLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                                }) { Text("Configurar", color = BrandPrimary, fontWeight = FontWeight.Bold) }
                            }
                        )
                    }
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
        if (!hasPreciseLocation()) {
            locationReady = false
            return
        }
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
                                && lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED)
                            ) {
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
                        showEnableGpsDialog = true
                    }
                }
            }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        pendingEmergenciaId = intent.getStringExtra(EXTRA_EMERGENCIA_ID)
        pendingEmergenciaCoaccion = intent.getBooleanExtra(EXTRA_COACCION, false)
    }

    private fun offerBackgroundLocationIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && ContextCompat.checkSelfPermission(
                this, Manifest.permission.ACCESS_BACKGROUND_LOCATION
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            showBackgroundLocationDialog = true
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
        const val EXTRA_COACCION = "ES_COACCION"
    }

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
