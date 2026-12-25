package com.chaclacayo.vecino.ui.estado

import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.c3.core.map.AnimatedVehicleMarker
import com.chaclacayo.c3.core.map.VectorBitmapDescriptor
import com.chaclacayo.vecino.ui.theme.AlertRed
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.C3TabularNumberStyle
import com.chaclacayo.vecino.ui.theme.CoactionViolet
import com.chaclacayo.vecino.ui.theme.ServiceFire
import com.chaclacayo.vecino.ui.theme.StateCancelled
import com.chaclacayo.vecino.ui.theme.StateEscalated
import com.chaclacayo.vecino.ui.theme.StateOnSite
import com.chaclacayo.vecino.ui.theme.SuccessGreen
import com.chaclacayo.vecino.ui.theme.SuccessGreenSoft
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceSubtle
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary
import com.chaclacayo.vecino.ui.theme.VecinoMapStyle
import com.chaclacayo.vecino.ui.theme.WarningOrange
import com.chaclacayo.vecino.ui.theme.resolveVecinoServiceMeta
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState
import com.google.maps.android.compose.Polyline
import com.google.maps.android.compose.rememberCameraPositionState

@Composable
fun EstadoEmergenciaScreen(
    emergenciaId: String,
    onBack: () -> Unit = {},
    viewModel: EstadoEmergenciaViewModel = hiltViewModel()
) {
    LaunchedEffect(emergenciaId) {
        viewModel.bind(emergenciaId)
    }

    val uiState by viewModel.uiState.collectAsState()
    val estado = uiState.estado
    val patrullaId = uiState.patrullaId
    val tieneAudio = uiState.tieneAudio
    val etaMinutos = uiState.etaMinutos
    val tipo = uiState.tipo
    val esCoaccion = uiState.esCoaccion
    val emergenciaLat = uiState.emergenciaLat
    val emergenciaLng = uiState.emergenciaLng
    val patrullaLat = uiState.patrullaLat
    val patrullaLng = uiState.patrullaLng
    var distanciaMts by remember(uiState.distanciaMts) { mutableStateOf(uiState.distanciaMts) }
    val progresoPct = uiState.progresoPct
    val rutaDisponible = uiState.rutaDisponible
    val routePoints = uiState.routePoints
    val positionTime = uiState.positionTime
    val positionUnit = uiState.positionUnit
    val heading = uiState.heading
    val connected = uiState.connected
    val trackingDenied = uiState.trackingDenied
    val positionAge = uiState.positionAge
    val activeTracking = uiState.activeTracking
    val positionFresh = uiState.positionFresh
    val patrullaNombre = uiState.patrullaNombre
    val patrullaPlaca = uiState.patrullaPlaca
    val patrullaTelefono = uiState.patrullaTelefono

    val context = LocalContext.current

    val typeName = when (tipo) {
        "BOMBEROS" -> "Unidad de bomberos"
        "SALUD" -> "Ambulancia SAMU"
        else -> "Unidad Serenazgo"
    }

    val (statusColor, statusText) = when {
        esCoaccion && estado == "DESPACHADA" -> CoactionViolet to "Asistencia prioritaria en camino"
        estado == "PENDIENTE_SIN_UNIDAD" -> WarningOrange to "Servicio notificado · buscando unidad"
        estado == "ESCALADA" -> StateEscalated to "Caso escalado a apoyo externo"
        estado == "PENDIENTE" -> AlertRed to "Alerta recibida"
        estado == "DESPACHADA" -> SuccessGreen to "$typeName en camino"
        estado == "EN_LUGAR" || estado == "EN_SITIO" -> StateOnSite to "$typeName en el lugar"
        estado == "RESUELTA" -> SuccessGreen to "Incidente resuelto"
        estado == "CANCELADA" -> StateCancelled to "Alerta cancelada"
        estado == "COACCION" -> CoactionViolet to "Alerta prioritaria activa"
        else -> TextSecondary to estado.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() }
    }

    val cameraPositionState = rememberCameraPositionState()
    var recenter by remember { mutableIntStateOf(0) }
    var isNightMap by remember { mutableStateOf(false) }

    LaunchedEffect(emergenciaId, patrullaId, emergenciaLat != null, patrullaLat != null, recenter) {
        val eLat = emergenciaLat
        val eLng = emergenciaLng
        val pLat = patrullaLat
        val pLng = patrullaLng

        if (eLat != null && eLng != null) {
            val isZero = eLat == 0.0 && eLng == 0.0
            if (pLat != null && pLng != null) {
                try {
                    if (isZero) {
                        cameraPositionState.animate(
                            CameraUpdateFactory.newLatLngZoom(LatLng(pLat, pLng), 16f)
                        )
                    } else {
                        val bounds = LatLngBounds.Builder()
                            .include(LatLng(eLat, eLng))
                            .include(LatLng(pLat, pLng))
                            .build()
                        cameraPositionState.animate(
                            CameraUpdateFactory.newLatLngBounds(bounds, 150)
                        )
                    }
                } catch (_: Exception) {
                    cameraPositionState.animate(
                        CameraUpdateFactory.newLatLngZoom(LatLng(pLat, pLng), 16f)
                    )
                }
            } else {
                distanciaMts = null
                if (!isZero) {
                    cameraPositionState.position = CameraPosition.fromLatLngZoom(LatLng(eLat, eLng), 16f)
                } else {
                    cameraPositionState.position = CameraPosition.fromLatLngZoom(LatLng(-11.9765, -76.7725), 13f)
                }
            }
        }
    }

    var isFullScreenMap by remember { mutableStateOf(false) }
    val mapProperties = remember(isNightMap) {
        MapProperties(
            mapStyleOptions = if (isNightMap) VecinoMapStyle.darkNight() else VecinoMapStyle.warmDaylight()
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
    ) {
        if (emergenciaLat != null && emergenciaLng != null) {
            GoogleMap(
                modifier = Modifier.fillMaxSize(),
                cameraPositionState = cameraPositionState,
                properties = mapProperties,
                uiSettings = MapUiSettings(
                    zoomControlsEnabled = false,
                    compassEnabled = false,
                    myLocationButtonEnabled = false
                )
            ) {
                if (emergenciaLat != 0.0 && emergenciaLng != 0.0) {
                    Marker(
                        state = MarkerState(position = LatLng(emergenciaLat, emergenciaLng)),
                        title = "Mi ubicación",
                        icon = BitmapDescriptorFactory.defaultMarker(BitmapDescriptorFactory.HUE_RED)
                    )
                }

                if (patrullaLat != null && patrullaLng != null && positionUnit == patrullaId && activeTracking) {
                    val patrolContext = LocalContext.current
                    val serviceMeta = resolveVecinoServiceMeta(tipo)
                    val patrolIcon = remember(patrolContext, serviceMeta.vehicleRes) {
                        VectorBitmapDescriptor.fromDrawable(patrolContext, serviceMeta.vehicleRes, sizeDp = 44)
                    }
                    key(positionUnit) {
                        AnimatedVehicleMarker(
                            position = LatLng(patrullaLat, patrullaLng),
                            timestamp = positionTime,
                            heading = heading,
                            route = routePoints,
                            fresh = positionFresh,
                            iconOffset = 0f,
                            title = patrullaNombre ?: "Unidad asignada",
                            icon = patrolIcon
                        )
                    }
                }
                if (routePoints.isNotEmpty() && positionUnit == patrullaId && activeTracking) {
                    Polyline(
                        points = routePoints,
                        color = BrandPrimary,
                        width = 12f
                    )
                }
            }
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = BrandPrimary)
            }
        }

        // Top Bar flotante: botón regresar + píldora de estado
        if (!isFullScreenMap) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(top = 10.dp, start = 12.dp, end = 12.dp)
                    .align(Alignment.TopCenter),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    onClick = onBack,
                    shape = C3Shapes.Control,
                    color = SurfaceCard.copy(alpha = 0.96f),
                    border = BorderStroke(C3Border.Strong, BorderStrong),
                    shadowElevation = C3Elevation.Float,
                    modifier = Modifier.size(44.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Volver a inicio",
                            tint = TextPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }

                if (emergenciaLat != null) {
                    Surface(
                        shape = C3Shapes.Control,
                        color = SurfaceCard.copy(alpha = 0.96f),
                        border = BorderStroke(C3Border.Strong, BorderStrong),
                        shadowElevation = C3Elevation.Float
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .background(statusColor, CircleShape)
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = statusText,
                                color = TextPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.5.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (patrullaId != null && activeTracking && positionFresh) {
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = "Hace ${positionAge.coerceAtLeast(0) / 1000} s",
                                    color = TextMuted,
                                    fontSize = 10.5.sp,
                                    style = C3TabularNumberStyle
                                )
                            }
                        }
                    }
                }
            }
        }

        // FABs laterales de mapa (Centrar + Día/Noche)
        Column(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .statusBarsPadding()
                .padding(top = 66.dp, end = 12.dp),
            horizontalAlignment = Alignment.End,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (patrullaId != null && activeTracking && (!connected || trackingDenied || !positionFresh)) {
                Surface(
                    color = SurfaceCard.copy(alpha = 0.96f),
                    shape = C3Shapes.Small,
                    border = BorderStroke(C3Border.Subtle, BorderColor),
                    shadowElevation = C3Elevation.Card
                ) {
                    Text(
                        text = when {
                            !connected -> "Sin conexión · última posición"
                            trackingDenied -> "Reconectando seguimiento…"
                            positionTime == 0L -> "Esperando GPS unidad"
                            else -> "Señal atrasada"
                        },
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                        color = WarningOrange,
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        style = C3TabularNumberStyle
                    )
                }
            }

            Surface(
                onClick = { recenter++ },
                shape = C3Shapes.Control,
                color = SurfaceCard.copy(alpha = 0.96f),
                border = BorderStroke(C3Border.Strong, BorderStrong),
                shadowElevation = C3Elevation.Float,
                modifier = Modifier.size(44.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Outlined.MyLocation,
                        contentDescription = "Centrar mapa",
                        tint = TextPrimary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            Surface(
                onClick = { isNightMap = !isNightMap },
                shape = C3Shapes.Control,
                color = if (isNightMap) BrandPrimary else SurfaceCard.copy(alpha = 0.96f),
                border = BorderStroke(C3Border.Strong, if (isNightMap) Color(0x73FBBF24) else BorderStrong),
                shadowElevation = C3Elevation.Float,
                modifier = Modifier.size(44.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = if (isNightMap) Icons.Outlined.LightMode else Icons.Outlined.DarkMode,
                        contentDescription = if (isNightMap) "Cambiar a mapa diurno" else "Cambiar a mapa nocturno",
                        tint = if (isNightMap) Color(0xFFFBBF24) else TextPrimary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        // Botón salir de pantalla completa
        AnimatedVisibility(
            visible = isFullScreenMap,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 20.dp)
        ) {
            Button(
                onClick = { isFullScreenMap = false },
                colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = BrandInkOnPrimary),
                shape = C3Shapes.Control,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
            ) {
                Text("Mostrar panel de seguimiento", fontWeight = FontWeight.SemiBold)
            }
        }

        // Panel inferior de seguimiento
        AnimatedVisibility(
            visible = !isFullScreenMap,
            enter = slideInVertically(initialOffsetY = { it }) + fadeIn(),
            exit = slideOutVertically(targetOffsetY = { it }) + fadeOut(),
            modifier = Modifier.align(Alignment.BottomCenter)
        ) {
            TarjetaEstadoEmergencia(
                estado = estado,
                tipo = tipo,
                tieneAudio = tieneAudio,
                distanciaMts = if (positionFresh) distanciaMts else null,
                etaMinutos = if (positionFresh && rutaDisponible) etaMinutos else null,
                progresoPct = if (positionFresh && rutaDisponible) progresoPct else null,
                rutaDisponible = rutaDisponible && positionFresh,
                patrullaNombre = patrullaNombre,
                patrullaId = patrullaId,
                patrullaPlaca = patrullaPlaca,
                patrullaTelefono = patrullaTelefono,
                onCallPatrulla = { tel ->
                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$tel")))
                },
                onBackHome = onBack,
                onVerRutaClick = { isFullScreenMap = true }
            )
        }
    }
}

@Composable
fun TarjetaEstadoEmergencia(
    estado: String,
    tipo: String,
    tieneAudio: Boolean = false,
    distanciaMts: Float?,
    etaMinutos: Int?,
    progresoPct: Int?,
    rutaDisponible: Boolean,
    patrullaNombre: String?,
    patrullaId: String?,
    patrullaPlaca: String?,
    patrullaTelefono: String? = null,
    onCallPatrulla: (String) -> Unit = {},
    onBackHome: () -> Unit = {},
    onVerRutaClick: () -> Unit
) {
    val esTerminal = estado in listOf("RESUELTA", "CANCELADA")
    val activeStep = when (estado) {
        "PENDIENTE", "PENDIENTE_SIN_UNIDAD", "ESCALADA", "COACCION" -> 0
        "DESPACHADA" -> 1
        "EN_LUGAR", "EN_SITIO" -> 2
        "RESUELTA" -> 3
        else -> -1
    }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
        color = SurfaceCard,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Panel
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 18.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(11.dp)
        ) {
            Box(
                modifier = Modifier
                    .align(Alignment.CenterHorizontally)
                    .width(36.dp)
                    .height(4.dp)
                    .clip(C3Shapes.Pill)
                    .background(Color(0xFFD1D5DB))
            )

            if (activeStep >= 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf("Recibida", "En camino", "En sitio", "Resuelta").forEachIndexed { idx, stepLabel ->
                        val isDone = idx < activeStep || estado == "RESUELTA"
                        val isCurrent = idx == activeStep && estado != "RESUELTA"
                        val barColor = when {
                            isDone -> SuccessGreen
                            isCurrent && (estado == "PENDIENTE_SIN_UNIDAD" || estado == "ESCALADA") -> WarningOrange
                            isCurrent -> BrandPrimary
                            else -> SurfaceSubtle
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(4.dp)
                                    .clip(C3Shapes.Pill)
                                    .background(barColor)
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = stepLabel,
                                fontSize = 10.5.sp,
                                fontWeight = if (isDone || isCurrent) FontWeight.SemiBold else FontWeight.Normal,
                                color = if (isDone || isCurrent) TextPrimary else TextMuted,
                                maxLines = 1
                            )
                        }
                    }
                }
            }

            if (estado == "PENDIENTE") {
                LinearProgressIndicator(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(C3Shapes.Pill),
                    color = BrandPrimary,
                    trackColor = SurfaceSubtle
                )
                Column {
                    Text(
                        text = "Buscando unidad disponible",
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Text(
                        text = "Central C3 ya recibió tu alerta y está asignando la unidad más cercana.",
                        fontSize = 12.5.sp,
                        color = TextSecondary
                    )
                }
                if (tieneAudio) AudioBackupPill()
            } else {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = when (estado) {
                            "RESUELTA" -> "Atención finalizada con éxito"
                            "CANCELADA" -> "Alerta cancelada"
                            "EN_LUGAR", "EN_SITIO" -> "La unidad llegó al punto de tu alerta"
                            "PENDIENTE_SIN_UNIDAD" -> "Unidades locales ocupadas · apoyo notificado"
                            "ESCALADA" -> "Caso escalado a apoyo externo"
                            else -> {
                                val distLabel = distanciaMts?.let { meters ->
                                    if (meters >= 1000f) String.format(java.util.Locale.US, " · %.1f km", meters / 1000f)
                                    else " · ${meters.toInt()} m"
                                }.orEmpty()
                                (etaMinutos?.let { "Llega en aprox. ${it.coerceAtLeast(1)} min" }
                                    ?: "Calculando tiempo de llegada…") + distLabel
                            }
                        },
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = when (estado) {
                            "RESUELTA" -> SuccessGreen
                            "EN_LUGAR", "EN_SITIO" -> StateOnSite
                            "CANCELADA" -> StateCancelled
                            "PENDIENTE_SIN_UNIDAD", "ESCALADA" -> WarningOrange
                            else -> TextPrimary
                        },
                        style = if (estado == "DESPACHADA") C3TabularNumberStyle else androidx.compose.material3.LocalTextStyle.current,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )

                    if (estado == "DESPACHADA") {
                        Spacer(Modifier.height(6.dp))
                        val percent = progresoPct?.coerceIn(0, 99)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(6.dp)
                                    .clip(C3Shapes.Pill)
                                    .background(SurfaceSubtle)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxHeight()
                                        .fillMaxWidth(fraction = (percent ?: 15) / 100f)
                                        .clip(C3Shapes.Pill)
                                        .background(BrandPrimary)
                                )
                            }
                            Text(
                                text = percent?.let { "$it%" } ?: "En ruta",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary,
                                style = C3TabularNumberStyle
                            )
                        }
                    } else if (estado != "DESPACHADA") {
                        Spacer(Modifier.height(3.dp))
                        Text(
                            text = when (estado) {
                                "RESUELTA" -> "El incidente fue cerrado por la unidad asignada."
                                "CANCELADA" -> "Esta emergencia fue cancelada antes del arribo."
                                "EN_LUGAR", "EN_SITIO" -> "El personal de respuesta ya está en tu ubicación."
                                else -> "Tu alerta continúa activa bajo monitoreo de Central C3."
                            },
                            fontSize = 12.5.sp,
                            color = TextSecondary
                        )
                    }
                }

                if (tieneAudio && !esTerminal) {
                    AudioBackupPill()
                }

                if (patrullaId != null || patrullaNombre != null || patrullaPlaca != null) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = C3Shapes.Control,
                        color = BgApp,
                        border = BorderStroke(C3Border.Subtle, BorderColor),
                        shadowElevation = C3Elevation.Card
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                shape = C3Shapes.Small,
                                color = SurfaceCard,
                                border = BorderStroke(C3Border.Subtle, BorderColor),
                                shadowElevation = C3Elevation.Card,
                                modifier = Modifier.size(40.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.DirectionsCar,
                                        contentDescription = null,
                                        tint = BrandPrimary,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                            Spacer(Modifier.width(11.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = patrullaNombre ?: "Unidad asignada",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (!patrullaPlaca.isNullOrBlank()) {
                                    Text(
                                        text = "Placa $patrullaPlaca",
                                        fontSize = 11.5.sp,
                                        color = TextSecondary,
                                        style = C3TabularNumberStyle
                                    )
                                }
                            }
                            if (!patrullaTelefono.isNullOrBlank() && !esTerminal) {
                                Button(
                                    onClick = { onCallPatrulla(patrullaTelefono) },
                                    shape = C3Shapes.Small,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = BrandPrimary,
                                        contentColor = BrandInkOnPrimary
                                    ),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                    modifier = Modifier.height(40.dp)
                                ) {
                                    Icon(Icons.Default.Phone, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(Modifier.width(5.dp))
                                    Text("Llamar", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                } else if (!esTerminal) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Schedule, contentDescription = null, tint = WarningOrange, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Central C3 está gestionando la asignación de unidad.", color = TextSecondary, fontSize = 12.5.sp)
                    }
                }
            }

            HorizontalDivider(color = BorderColor)

            if (esTerminal) {
                Button(
                    onClick = onBackHome,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = C3Shapes.Control,
                    colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = BrandInkOnPrimary)
                ) {
                    Text("Volver a inicio", fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp)
                }
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onVerRutaClick,
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp),
                        shape = C3Shapes.Control,
                        border = BorderStroke(1.dp, BorderStrong),
                        colors = ButtonDefaults.outlinedButtonColors(
                            containerColor = SurfaceCard,
                            contentColor = TextPrimary
                        )
                    ) {
                        Text("Mapa completo", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    }
                    Button(
                        onClick = onBackHome,
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp),
                        shape = C3Shapes.Control,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SurfaceSubtle,
                            contentColor = TextPrimary
                        )
                    ) {
                        Text("Volver a inicio", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun AudioBackupPill() {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = C3Shapes.Small,
        color = BgApp,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Card
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 11.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Default.Mic, contentDescription = null, tint = SuccessGreen, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(8.dp))
            Text(
                text = "Respaldo de audio encriptado sincronizado con Central C3",
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Medium,
                color = TextSecondary
            )
        }
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFE5E4DF)
@Composable
fun PreviewTarjetaEstadoEmergencia() {
    Box(modifier = Modifier.fillMaxSize().padding(top = 100.dp)) {
        TarjetaEstadoEmergencia(
            estado = "DESPACHADA",
            tipo = "POLICIA",
            distanciaMts = 400f,
            etaMinutos = 2,
            progresoPct = 80,
            rutaDisponible = true,
            patrullaNombre = "Unidad SER-04",
            patrullaId = "demo",
            patrullaPlaca = "EUD-814",
            onVerRutaClick = {}
        )
    }
}
