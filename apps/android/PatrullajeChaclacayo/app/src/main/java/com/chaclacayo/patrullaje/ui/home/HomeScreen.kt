package com.chaclacayo.patrullaje.ui.home

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Brightness2
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.patrullaje.service.AlarmService
import com.chaclacayo.patrullaje.service.LocationTelemetryService
import com.chaclacayo.patrullaje.ui.theme.AlertRed
import com.chaclacayo.patrullaje.ui.theme.AlertRedSoft
import com.chaclacayo.patrullaje.ui.theme.AlertRedText
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.BrandSoft
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.C3TabularNumberStyle
import com.chaclacayo.patrullaje.ui.theme.StateCancelled
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.theme.WarningOrange
import com.chaclacayo.patrullaje.ui.theme.WarningText
import com.chaclacayo.patrullaje.ui.theme.resolvePatrolServiceMeta
import com.chaclacayo.patrullaje.ui.theme.PatrullajeMapStyle
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.rememberCameraPositionState
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(
    onLogout: () -> Unit,
    onNavigateToDetalle: (String) -> Unit = {},
    viewModel: HomeViewModel = hiltViewModel()
) {
    val estado by viewModel.estado.collectAsState()
    val cambiandoEstado by viewModel.cambiandoEstado.collectAsState()
    val errorEstado by viewModel.errorEstado.collectAsState()
    val tipoServicio by viewModel.tipoServicio.collectAsState()
    val nombreUnidad by viewModel.nombreUnidad.collectAsState()
    val emergenciaActiva by viewModel.emergenciaActivaId.collectAsState()
    val ubicacion by viewModel.ubicacion.collectAsState()
    val context = LocalContext.current
    val serviceMeta = resolvePatrolServiceMeta(tipoServicio)
    val coroutineScope = rememberCoroutineScope()

    // Normal daylight warm map by default (user-requested; toggleable via Luna/Sol FAB)
    var nightMapEnabled by remember { mutableStateOf(false) }
    var showConfirmEndShift by remember { mutableStateOf(false) }

    var hasLocationPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        )
    }
    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                hasLocationPermission = ContextCompat.checkSelfPermission(
                    context, Manifest.permission.ACCESS_FINE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val cameraPositionState = rememberCameraPositionState()

    LaunchedEffect(Unit) {
        viewModel.telemetriaEvent.collect { shouldStart ->
            if (shouldStart) startTelemetryService(context)
            else stopTelemetryService(context)
        }
    }

    LaunchedEffect(Unit) {
        viewModel.nuevaEmergenciaEvent.collect { (emergenciaId, isCoaccion) ->
            if (isCoaccion) {
                AlarmService.stopAlarm(context)
            } else if (!AlarmService.isActiveFor(emergenciaId)) {
                AlarmService.startAlarm(context, emergenciaId)
            }
        }
    }

    LaunchedEffect(estado, hasLocationPermission) {
        if (estado == "DISPONIBLE" || estado == "EN_SERVICIO") {
            startTelemetryService(context)
        } else {
            stopTelemetryService(context)
        }
    }

    LaunchedEffect(ubicacion != null) {
        ubicacion?.let { target ->
            try {
                cameraPositionState.animate(
                    update = CameraUpdateFactory.newLatLngZoom(target, 16f),
                    durationMs = 1200
                )
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        // Mapa continuo edge-to-edge detrás de la isla flotante y tarjeta inferior
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = cameraPositionState,
            properties = MapProperties(
                isMyLocationEnabled = hasLocationPermission,
                mapStyleOptions = if (nightMapEnabled) PatrullajeMapStyle.darkNight() else PatrullajeMapStyle.warmDaylight()
            ),
            uiSettings = MapUiSettings(
                zoomControlsEnabled = false,
                myLocationButtonEnabled = false,
                compassEnabled = false
            )
        )

        // Top Floating HUD Pills
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(top = 10.dp, start = 16.dp, end = 16.dp)
                .align(Alignment.TopCenter),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            val dotColor = when (estado) {
                "DISPONIBLE" -> SuccessGreen
                "EN_SERVICIO" -> Color(0xFFB45309)
                else -> StateCancelled
            }

            Surface(
                shape = C3Shapes.Pill,
                color = Color.White.copy(alpha = 0.96f),
                border = BorderStroke(1.dp, BorderSubtle),
                shadowElevation = 8.dp
            ) {
                Row(
                    modifier = Modifier.height(48.dp).padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    Box(Modifier.size(8.dp).background(dotColor, CircleShape))
                    Text(
                        text = nombreUnidad.ifBlank { "Unidad C3" },
                        style = C3TabularNumberStyle,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Box(Modifier.width(1.dp).height(14.dp).background(BorderSubtle))
                    Text(
                        text = serviceMeta.label,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextSecondary
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Surface(
                    onClick = {
                        val target = ubicacion
                        if (target != null) {
                            coroutineScope.launch {
                                try {
                                    cameraPositionState.animate(
                                        update = CameraUpdateFactory.newLatLngZoom(target, 16.5f),
                                        durationMs = 700
                                    )
                                } catch (_: Exception) { }
                            }
                        } else {
                            Toast.makeText(context, "Esperando señal GPS de la unidad…", Toast.LENGTH_SHORT).show()
                        }
                    },
                    shape = CircleShape,
                    color = Color.White.copy(alpha = 0.96f),
                    border = BorderStroke(1.dp, BorderSubtle),
                    shadowElevation = 8.dp,
                    modifier = Modifier.size(48.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Filled.GpsFixed,
                            contentDescription = "Centrar mapa en mi unidad",
                            tint = TextPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }

                Surface(
                    onClick = { nightMapEnabled = !nightMapEnabled },
                    shape = CircleShape,
                    color = if (nightMapEnabled) BrandPrimary else Color.White.copy(alpha = 0.96f),
                    border = BorderStroke(
                        1.dp,
                        if (nightMapEnabled) WarningOrange.copy(alpha = 0.45f) else BorderSubtle
                    ),
                    shadowElevation = 8.dp,
                    modifier = Modifier.size(48.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (nightMapEnabled) Icons.Filled.LightMode else Icons.Filled.Brightness2,
                            contentDescription = if (nightMapEnabled) "Cambiar a mapa diurno" else "Activar mapa nocturno",
                            tint = if (nightMapEnabled) WarningOrange else TextPrimary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
            }
        }

        // Bottom Floating Dock Card above Floating Navigation Island
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(start = 16.dp, end = 16.dp, bottom = 92.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            val hasAssignedMission = estado == "EN_SERVICIO" && emergenciaActiva != null

            // Tarjeta de Misión Asignada
            AnimatedVisibility(
                visible = hasAssignedMission,
                enter = slideInVertically { it / 2 } + fadeIn(),
                exit = slideOutVertically { it / 2 } + fadeOut()
            ) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = C3Shapes.Panel,
                    color = Color(0xFFFFFBFB),
                    border = BorderStroke(1.5.dp, AlertRed.copy(alpha = 0.35f)),
                    shadowElevation = 12.dp
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterHorizontally)
                                .width(34.dp)
                                .height(4.dp)
                                .background(Color(0x2418181B), CircleShape)
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Surface(
                                shape = C3Shapes.Pill,
                                color = AlertRed
                            ) {
                                Text(
                                    text = "P1",
                                    color = Color.White,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Emergencia asignada",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontSize = 18.sp,
                                    color = TextPrimary
                                )
                                Text(
                                    text = "Despacho activo · ${serviceMeta.label}",
                                    fontSize = 12.5.sp,
                                    color = TextSecondary
                                )
                            }
                        }

                        Button(
                            onClick = { emergenciaActiva?.let { onNavigateToDetalle(it) } },
                            modifier = Modifier.fillMaxWidth().height(54.dp),
                            shape = C3Shapes.Pill,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = BrandPrimary,
                                contentColor = Color.White
                            )
                        ) {
                            Text("Ver detalles y ruta", style = MaterialTheme.typography.labelLarge)
                            Spacer(Modifier.width(8.dp))
                            Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }

            // Tarjeta normal de Turno / Disponibilidad
            AnimatedVisibility(
                visible = !hasAssignedMission,
                enter = fadeIn(),
                exit = fadeOut()
            ) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = C3Shapes.Panel,
                    color = SurfaceCard.copy(alpha = 0.97f),
                    border = BorderStroke(1.dp, BorderSubtle),
                    shadowElevation = 12.dp
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterHorizontally)
                                .width(34.dp)
                                .height(4.dp)
                                .background(Color(0x2418181B), CircleShape)
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                                Text(
                                    text = when (estado) {
                                        "DISPONIBLE" -> "En línea · Disponible"
                                        "EN_SERVICIO" -> "En servicio activo"
                                        else -> "Fuera de servicio"
                                    },
                                    style = MaterialTheme.typography.titleMedium,
                                    fontSize = 18.5.sp,
                                    color = TextPrimary
                                )
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = when (estado) {
                                        "DISPONIBLE" -> if (hasLocationPermission && ubicacion != null) "GPS activo · Listo para despacho" else "Esperando posición GPS precisa"
                                        "EN_SERVICIO" -> "Atendiendo asignación de Central C3"
                                        else -> "Activa el turno para recibir misiones"
                                    },
                                    fontSize = 12.5.sp,
                                    color = TextSecondary
                                )
                            }
                            Surface(
                                shape = C3Shapes.Pill,
                                color = BrandSoft
                            ) {
                                Text(
                                    text = serviceMeta.label,
                                    color = TextPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                            }
                        }

                        errorEstado?.let { err ->
                            Surface(
                                shape = C3Shapes.Control,
                                color = AlertRedSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
                                    Text(err, color = AlertRedText, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                                    TextButton(
                                        onClick = {
                                            context.startActivity(
                                                Intent(
                                                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                                    Uri.parse("package:${context.packageName}")
                                                )
                                            )
                                        },
                                        contentPadding = PaddingValues(horizontal = 0.dp, vertical = 2.dp)
                                    ) {
                                        Text("Configurar permisos", color = BrandPrimary, fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                                    }
                                }
                            }
                        }

                        val isAvailable = estado == "DISPONIBLE"
                        val isOffDuty = estado == "FUERA_DE_SERVICIO"

                        Button(
                            onClick = {
                                if (isAvailable) showConfirmEndShift = true
                                else viewModel.cambiarEstado()
                            },
                            modifier = Modifier.fillMaxWidth().height(54.dp),
                            enabled = estado != "EN_SERVICIO" && !cambiandoEstado,
                            shape = C3Shapes.Pill,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (isOffDuty) BrandPrimary else AlertRedSoft,
                                contentColor = if (isOffDuty) Color.White else AlertRedText,
                                disabledContainerColor = BrandSoft,
                                disabledContentColor = TextSecondary
                            ),
                            elevation = if (isOffDuty) ButtonDefaults.buttonElevation(defaultElevation = 3.dp) else null
                        ) {
                            if (cambiandoEstado) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = if (isOffDuty) Color.White else AlertRedText
                                )
                                Spacer(Modifier.width(8.dp))
                                Text("Confirmando cambio…", fontWeight = FontWeight.Bold)
                            } else {
                                Text(
                                    text = when {
                                        isOffDuty -> "Iniciar patrullaje"
                                        isAvailable -> "Finalizar patrullaje"
                                        else -> "Emergencia en curso"
                                    },
                                    style = MaterialTheme.typography.labelLarge
                                )
                            }
                        }
                    }
                }
            }
        }

        if (showConfirmEndShift) {
            AlertDialog(
                onDismissRequest = { showConfirmEndShift = false },
                containerColor = SurfaceCard,
                shape = C3Shapes.Panel,
                titleContentColor = TextPrimary,
                textContentColor = TextSecondary,
                title = { Text("Finalizar patrullaje", fontWeight = FontWeight.ExtraBold) },
                text = { Text("Tu unidad dejará de estar disponible para nuevos despachos hasta que inicies turno nuevamente.") },
                dismissButton = {
                    TextButton(onClick = { showConfirmEndShift = false }) {
                        Text("Seguir disponible", color = TextSecondary, fontWeight = FontWeight.Bold)
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        showConfirmEndShift = false
                        viewModel.cambiarEstado()
                    }) {
                        Text("Finalizar", color = AlertRedText, fontWeight = FontWeight.Bold)
                    }
                }
            )
        }
    }
}

private fun startTelemetryService(context: Context) {
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
        != PackageManager.PERMISSION_GRANTED
    ) return
    val intent = Intent(context, LocationTelemetryService::class.java)
    ContextCompat.startForegroundService(context, intent)
}

private fun stopTelemetryService(context: Context) {
    val intent = Intent(context, LocationTelemetryService::class.java)
    context.stopService(intent)
}
