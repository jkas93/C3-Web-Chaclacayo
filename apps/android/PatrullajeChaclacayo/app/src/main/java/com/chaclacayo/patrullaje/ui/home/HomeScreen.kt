package com.chaclacayo.patrullaje.ui.home

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.patrullaje.service.AlarmService
import com.chaclacayo.patrullaje.service.LocationTelemetryService
import androidx.compose.animation.core.animateFloat
import android.Manifest
import android.content.pm.PackageManager
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.rememberCameraPositionState
import com.chaclacayo.c3.core.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.*

private data class ServicioBadgeConfig(val label: String, val color: Color, val bgColor: Color)

private fun getServicioConfig(tipo: String) = when (tipo) {
    "SALUD"    -> ServicioBadgeConfig("Salud", HealthTeal, HealthTeal.copy(alpha = 0.14f))
    "BOMBEROS" -> ServicioBadgeConfig("Bomberos", FireOrange, FireOrange.copy(alpha = 0.14f))
    else       -> ServicioBadgeConfig("Seguridad", AccentBlue, AccentBlue.copy(alpha = 0.14f))
}

@OptIn(ExperimentalMaterial3Api::class)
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
    val servicioConfig = getServicioConfig(tipoServicio)

    var hasLocationPermission by remember { mutableStateOf(ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.ACCESS_FINE_LOCATION
    ) == PackageManager.PERMISSION_GRANTED) }
    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                hasLocationPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val cameraPositionState = rememberCameraPositionState()

    LaunchedEffect(Unit) {
        viewModel.telemetriaEvent.collect { shouldStart ->
            if (shouldStart) {
                startTelemetryService(context)
            } else {
                stopTelemetryService(context)
            }
        }
    }

    LaunchedEffect(Unit) {
        viewModel.nuevaEmergenciaEvent.collect { emergenciaId ->
            if (!AlarmService.isActiveFor(emergenciaId)) {
                AlarmService.startAlarm(context, emergenciaId)
            }
        }
    }

    LaunchedEffect(estado, hasLocationPermission) {
        if (estado == "DISPONIBLE" || estado == "EN_SERVICIO") {
            startTelemetryService(context)
        } else stopTelemetryService(context)
    }

    LaunchedEffect(ubicacion != null) {
            if (ubicacion != null) {
                try {
                    cameraPositionState.animate(
                        update = CameraUpdateFactory.newLatLngZoom(ubicacion!!, 16f),
                        durationMs = 1500
                    )
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        // Mapa de fondo
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = cameraPositionState,
            properties = MapProperties(isMyLocationEnabled = hasLocationPermission),
            uiSettings = MapUiSettings(
                zoomControlsEnabled = false,
                myLocationButtonEnabled = true,
                compassEnabled = false
            )
        )

        // Contenido flotante sobre el mapa
        Column(
            modifier = Modifier.fillMaxSize()
        ) {
            // Cabecera: Píldora Flotante
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 48.dp, start = 20.dp, end = 20.dp),
                shape = C3Shapes.Card,
                color = Navy900.copy(alpha = 0.96f),
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderDark),
                shadowElevation = 6.dp
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 24.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "C3 PATRULLAJE",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                        if (nombreUnidad.isNotEmpty()) {
                            Text(
                                text = nombreUnidad,
                                fontSize = 12.sp,
                                color = TextMuted
                            )
                        }
                    }
                    Box(
                        modifier = Modifier
                            .background(servicioConfig.bgColor, RoundedCornerShape(12.dp))
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.DirectionsCar, contentDescription = null, tint = servicioConfig.color, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(servicioConfig.label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = servicioConfig.color)
                        }
                    }
                }
            }

            // Empujar el contenido principal hacia abajo
            Spacer(modifier = Modifier.weight(1f))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Panel,
                color = SurfaceDark.copy(alpha = 0.97f),
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderDark),
                shadowElevation = 8.dp
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "ESTADO ACTUAL",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextMuted,
                        letterSpacing = 1.sp
                    )
                    Spacer(modifier = Modifier.height(16.dp))

                    val infiniteTransition = androidx.compose.animation.core.rememberInfiniteTransition()
                    val pulseAlpha by infiniteTransition.animateFloat(
                        initialValue = 0.1f,
                        targetValue = 0.3f,
                        animationSpec = androidx.compose.animation.core.infiniteRepeatable(
                            animation = androidx.compose.animation.core.tween(1000),
                            repeatMode = androidx.compose.animation.core.RepeatMode.Reverse
                        ),
                        label = "pulseAlpha"
                    )

                    val estadoColor = when(estado) {
                        "DISPONIBLE" -> SuccessGreen
                        "EN_SERVICIO" -> WarningOrange
                        else -> TextMuted
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(80.dp)
                            .background(
                                estadoColor.copy(alpha = if (estado == "DISPONIBLE") pulseAlpha else 0.1f),
                                RoundedCornerShape(16.dp)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = estado.replace("_", " "),
                            fontSize = 24.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = estadoColor
                        )
                    }

                    Spacer(modifier = Modifier.height(24.dp))

                    errorEstado?.let {
                        Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 8.dp))
                        TextButton(onClick = { context.startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            android.net.Uri.parse("package:${context.packageName}"))) }) { Text("Configurar permisos") }
                    }
                    // Botón principal
                    Button(
                        onClick = { viewModel.cambiarEstado() },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(60.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (estado == "FUERA_DE_SERVICIO") SuccessGreen else AlertRed
                        ),
                        shape = RoundedCornerShape(16.dp),
                        enabled = estado != "EN_SERVICIO" && !cambiandoEstado
                    ) {
                        Text(
                            text = if (cambiandoEstado) "Confirmando cambio…" else if (estado == "FUERA_DE_SERVICIO") "Iniciar patrullaje" else "Finalizar patrullaje",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.sp
                        )
                    }
                }
            }
            
            // Tarjeta de Emergencia Asignada (Estilo Vecino App)
            androidx.compose.animation.AnimatedVisibility(
                visible = estado == "EN_SERVICIO" && emergenciaActiva != null,
                enter = androidx.compose.animation.slideInVertically() + androidx.compose.animation.fadeIn(),
                exit = androidx.compose.animation.slideOutVertically() + androidx.compose.animation.fadeOut()
            ) {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { emergenciaActiva?.let { onNavigateToDetalle(it) } },
                    shape = C3Shapes.Panel,
                    color = SurfaceDark.copy(alpha = 0.98f),
                    border = androidx.compose.foundation.BorderStroke(1.dp, AlertRed.copy(alpha = 0.55f)),
                    shadowElevation = 8.dp
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.Start
                    ) {
                        Text(
                            text = "CENTRAL C3",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextMuted
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Surface(shape = CircleShape, color = AlertRed.copy(alpha = 0.14f)) {
                                Icon(Icons.Filled.DirectionsCar, contentDescription = null, tint = AlertRed, modifier = Modifier.padding(8.dp).size(20.dp))
                            }
                            Spacer(Modifier.width(10.dp))
                            Text("EMERGENCIA ASIGNADA", fontSize = 19.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "Se requiere su unidad en el lugar de los hechos de forma inmediata.",
                            fontSize = 12.sp,
                            color = TextMuted,
                            lineHeight = 16.sp
                        )
                        Spacer(modifier = Modifier.height(16.dp))

                        // Botón de acción rápido
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .background(C3Cyan, C3Shapes.Control),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Ver detalles y ruta", fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = Navy900)
                        }
                    }
                }
            }
            
            androidx.compose.animation.AnimatedVisibility(
                visible = estado == "EN_SERVICIO" && emergenciaActiva == null,
                enter = androidx.compose.animation.fadeIn(),
                exit = androidx.compose.animation.fadeOut()
            ) {
                Text(
                    text = "Atendiendo una emergencia · no puedes finalizar el turno",
                    color = WarningOrange,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(top = 16.dp)
                )
            }

            }
        }
    }
}

private fun startTelemetryService(context: Context) {
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
        != PackageManager.PERMISSION_GRANTED) return
    val intent = Intent(context, LocationTelemetryService::class.java)
    ContextCompat.startForegroundService(context, intent)
}

private fun stopTelemetryService(context: Context) {
    val intent = Intent(context, LocationTelemetryService::class.java)
    context.stopService(intent)
}
