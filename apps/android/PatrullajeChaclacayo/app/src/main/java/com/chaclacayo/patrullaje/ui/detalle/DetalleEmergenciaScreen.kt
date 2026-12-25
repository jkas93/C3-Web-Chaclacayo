package com.chaclacayo.patrullaje.ui.detalle

import android.content.ActivityNotFoundException
import android.content.Intent
import android.media.MediaPlayer
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Brightness2
import androidx.compose.material.icons.filled.CenterFocusStrong
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Navigation
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.c3.core.map.AnimatedVehicleMarker
import com.chaclacayo.c3.core.map.VectorBitmapDescriptor
import com.chaclacayo.patrullaje.service.AlarmService
import com.chaclacayo.patrullaje.ui.theme.AlertRed
import com.chaclacayo.patrullaje.ui.theme.AlertRedSoft
import com.chaclacayo.patrullaje.ui.theme.AlertRedText
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.C3TabularNumberStyle
import com.chaclacayo.patrullaje.ui.theme.CoactionBgDark
import com.chaclacayo.patrullaje.ui.theme.CoactionSoft
import com.chaclacayo.patrullaje.ui.theme.CoactionViolet
import com.chaclacayo.patrullaje.ui.theme.PatrullajeMapStyle
import com.chaclacayo.patrullaje.ui.theme.StateCancelled
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SuccessGreenSoft
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.SurfaceSubtle
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.theme.WarningAmberSoft
import com.chaclacayo.patrullaje.ui.theme.WarningOrange
import com.chaclacayo.patrullaje.ui.theme.WarningText
import com.chaclacayo.patrullaje.ui.theme.resolvePatrolServiceMeta
import com.chaclacayo.patrullaje.ui.util.MapMarkers
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapType
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState
import com.google.maps.android.compose.Polyline
import com.google.maps.android.compose.rememberCameraPositionState
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun DetalleEmergenciaScreen(
    emergenciaId: String,
    onBack: () -> Unit,
    viewModel: DetalleEmergenciaViewModel = hiltViewModel()
) {
    LaunchedEffect(emergenciaId) {
        viewModel.bind(emergenciaId)
    }

    val uiState by viewModel.uiState.collectAsState()
    val emergencia = uiState.emergencia
    val loading = uiState.loading
    val confirmandoLlegada = uiState.confirmandoLlegada
    val llegadaConfirmada = uiState.llegadaConfirmada
    val mensajeLlegada = uiState.mensajeLlegada
    val myLat = uiState.myLat
    val myLon = uiState.myLon
    val positionTime = uiState.positionTime
    val heading = uiState.heading
    val destinoLat = uiState.destinoLat
    val destinoLon = uiState.destinoLon
    val routePoints = uiState.routePoints
    val routeAvailable = uiState.routeAvailable
    val etaMinutos = uiState.etaMinutos

    var audioPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var isPlayingAudio by remember { mutableStateOf(false) }
    // Mapa diurno cálido por defecto; alternable a nocturno con el botón Luna/Sol
    var nightMapEnabled by remember { mutableStateOf(false) }
    var sheetExpanded by remember { mutableStateOf(true) }
    var recenterTrigger by remember { mutableIntStateOf(0) }

    val context = LocalContext.current

    DisposableEffect(Unit) {
        onDispose {
            audioPlayer?.release()
        }
    }

    LaunchedEffect(emergenciaId) {
        AlarmService.stopAlarm(context)
    }

    if (loading) {
        Box(
            Modifier.fillMaxSize().background(BgApp),
            contentAlignment = Alignment.Center
        ) {
            CircularProgressIndicator(color = BrandPrimary)
        }
        return
    }

    val e = emergencia
    if (e == null) {
        Box(
            Modifier.fillMaxSize().background(BgApp),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Emergencia no encontrada", color = TextSecondary, style = MaterialTheme.typography.titleMedium)
                Button(
                    onClick = onBack,
                    shape = C3Shapes.Pill,
                    colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = Color.White)
                ) {
                    Text("Volver al mapa")
                }
            }
        }
        return
    }

    val isCoaccion = e.esCoaccion || e.estado == "COACCION"
    val seguimientoFinalizado = e.estado in listOf("RESUELTA", "CANCELADA")
    val serviceMeta = resolvePatrolServiceMeta(e.tipo)

    val patrullaPos = if (myLat != null && myLon != null) LatLng(myLat, myLon) else null
    val emergenciaPos = LatLng(destinoLat ?: e.latitud, destinoLon ?: e.longitud)
    val cameraPositionState = rememberCameraPositionState {
        position = CameraPosition.fromLatLngZoom(emergenciaPos, 16f)
    }

    LaunchedEffect(emergenciaId, patrullaPos != null, recenterTrigger) {
        if (patrullaPos != null) {
            try {
                val bounds = LatLngBounds.builder()
                    .include(patrullaPos)
                    .include(emergenciaPos)
                    .build()
                cameraPositionState.animate(
                    update = CameraUpdateFactory.newLatLngBounds(bounds, 140)
                )
            } catch (_: Exception) {
                cameraPositionState.animate(
                    update = CameraUpdateFactory.newLatLngZoom(emergenciaPos, 16f)
                )
            }
        } else {
            cameraPositionState.animate(
                update = CameraUpdateFactory.newLatLngZoom(emergenciaPos, 16f)
            )
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        // 1. Mapa continuo de fondo
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = cameraPositionState,
            properties = MapProperties(
                isMyLocationEnabled = false,
                mapType = MapType.NORMAL,
                mapStyleOptions = if (nightMapEnabled) PatrullajeMapStyle.darkNight() else PatrullajeMapStyle.warmDaylight()
            ),
            uiSettings = MapUiSettings(
                zoomControlsEnabled = false,
                myLocationButtonEnabled = false,
                compassEnabled = false
            )
        ) {
            val patrolIcon = remember(context, serviceMeta.vehicleRes) {
                VectorBitmapDescriptor.fromDrawable(context, serviceMeta.vehicleRes, sizeDp = 44)
            }
            if (patrullaPos != null && !seguimientoFinalizado) {
                AnimatedVehicleMarker(
                    position = patrullaPos,
                    timestamp = positionTime,
                    heading = heading,
                    route = routePoints,
                    iconOffset = 0f,
                    title = "Mi Patrulla",
                    icon = patrolIcon
                )
            }
            Marker(
                state = MarkerState(position = emergenciaPos),
                title = if (isCoaccion) "Alerta Coacción" else "Emergencia",
                icon = MapMarkers.createEmergenciaMarker(e.tipo, isCoaccion)
            )
            if (routePoints.isNotEmpty() && !seguimientoFinalizado) {
                Polyline(
                    points = routePoints,
                    color = if (nightMapEnabled) Color(0xFFFBBF24) else BrandPrimary,
                    width = 12f
                )
            }
        }

        // 2. Cápsula superior flotante estilo navegación (blanca en día, violeta sigilo en coacción)
        val distLabel = e.distanciaMetros?.let { meters ->
            if (meters >= 1000) String.format(Locale.US, "%.1f km", meters / 1000f) else "$meters m"
        }
        val capsuleTitle = when {
            e.estado == "RESUELTA" -> "Misión cerrada"
            e.estado == "CANCELADA" -> "Misión cancelada"
            e.estado == "EN_SITIO" || (llegadaConfirmada && e.estado == "DESPACHADA") -> "En el sitio"
            routeAvailable && etaMinutos != null && distLabel != null -> "$etaMinutos min · $distLabel"
            routeAvailable && etaMinutos != null -> "$etaMinutos min de llegada"
            distLabel != null -> "A $distLabel"
            patrullaPos == null -> "Obteniendo GPS…"
            else -> "Calculando ruta…"
        }
        val capsuleSub = if (isCoaccion) "Sigilo absoluto · Sin sirena" else "${serviceMeta.label} · En ruta al punto"

        Surface(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(top = 8.dp, start = 16.dp, end = 16.dp)
                .height(62.dp),
            shape = C3Shapes.Pill,
            color = if (isCoaccion) CoactionBgDark else Color.White.copy(alpha = 0.96f),
            border = BorderStroke(1.dp, if (isCoaccion) Color(0x5EC4B5FD) else BorderSubtle),
            shadowElevation = 10.dp
        ) {
            Row(
                modifier = Modifier.fillMaxSize().padding(horizontal = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.size(48.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Volver al mapa",
                        tint = if (isCoaccion) Color.White else TextPrimary
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = capsuleTitle,
                        style = C3TabularNumberStyle,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (isCoaccion) Color.White else TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = capsuleSub,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (isCoaccion) Color(0xFFEDE9FE) else TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Surface(
                    shape = C3Shapes.Pill,
                    color = if (e.prioridad == "P1") AlertRed else WarningAmberSoft
                ) {
                    Text(
                        text = e.prioridad,
                        color = if (e.prioridad == "P1") Color.White else WarningText,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.ExtraBold,
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                    )
                }

                IconButton(
                    onClick = { nightMapEnabled = !nightMapEnabled },
                    modifier = Modifier.size(48.dp)
                ) {
                    Icon(
                        imageVector = if (nightMapEnabled) Icons.Default.LightMode else Icons.Default.Brightness2,
                        contentDescription = if (nightMapEnabled) "Cambiar a mapa diurno" else "Activar mapa nocturno",
                        tint = when {
                            isCoaccion -> Color(0xFFDDD6FE)
                            nightMapEnabled -> WarningOrange
                            else -> TextPrimary
                        },
                        modifier = Modifier.size(19.dp)
                    )
                }
            }
        }

        // 3. Bloque inferior flotante: FAB Centrar + Hoja de Misión
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.End,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Surface(
                onClick = { recenterTrigger++ },
                shape = CircleShape,
                color = Color.White.copy(alpha = 0.96f),
                border = BorderStroke(1.dp, BorderSubtle),
                shadowElevation = 10.dp,
                modifier = Modifier.size(48.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Default.CenterFocusStrong,
                        contentDescription = "Centrar mapa en ruta",
                        tint = TextPrimary,
                        modifier = Modifier.size(21.dp)
                    )
                }
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Panel,
                color = SurfaceCard.copy(alpha = 0.98f),
                border = BorderStroke(1.dp, BorderSubtle),
                shadowElevation = 12.dp
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Botón manija interactivo (>= 48px área horizontal centrada)
                    Box(
                        modifier = Modifier
                            .align(Alignment.CenterHorizontally)
                            .width(96.dp)
                            .height(26.dp)
                            .clip(C3Shapes.Pill)
                            .clickable { sheetExpanded = !sheetExpanded },
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .width(36.dp)
                                .height(4.dp)
                                .background(Color(0xFF71717A), CircleShape)
                        )
                    }

                    // Identidad ciudadano + chip de estado
                    val (chipBg, chipFg, chipText) = when {
                        e.estado == "RESUELTA" -> Triple(SuccessGreenSoft, SuccessGreen, "Resuelta")
                        e.estado == "CANCELADA" -> Triple(SurfaceSubtle, StateCancelled, "Cancelada")
                        isCoaccion -> Triple(CoactionSoft, CoactionViolet, "Coacción")
                        e.estado == "EN_SITIO" || llegadaConfirmada -> Triple(WarningAmberSoft, WarningText, "En sitio")
                        else -> Triple(WarningAmberSoft, WarningText, "Despachada")
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text(
                                text = e.vecinoNombre.ifBlank { "Ciudadano verificado" },
                                style = MaterialTheme.typography.titleLarge,
                                fontSize = 19.sp,
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            val horaStr = remember(e.timestampMs) {
                                SimpleDateFormat("dd/MM · HH:mm:ss", Locale("es", "PE")).format(Date(e.timestampMs))
                            }
                            val docLabel = if (e.vecinoDni.isNotBlank()) "DNI ${e.vecinoDni}" else "ID ${e.vecinoId.take(10)}"
                            Text(
                                text = "$docLabel · $horaStr",
                                style = C3TabularNumberStyle,
                                fontSize = 12.5.sp,
                                color = TextSecondary
                            )
                        }

                        Surface(shape = C3Shapes.Pill, color = chipBg) {
                            Text(
                                text = chipText,
                                color = chipFg,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                            )
                        }
                    }

                    if (isCoaccion && !seguimientoFinalizado) {
                        Surface(
                            shape = C3Shapes.Control,
                            color = CoactionSoft,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Modo Sigilo activo · Sin sirena ni llamada al vecino",
                                color = CoactionViolet,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            )
                        }
                    }

                    // Botones de acción en píldora
                    if (!seguimientoFinalizado) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Button(
                                onClick = {
                                    val navLat = destinoLat ?: e.latitud
                                    val navLon = destinoLon ?: e.longitud
                                    val wazeUri = Uri.parse("waze://?ll=$navLat,$navLon&navigate=yes")
                                    val wazeIntent = Intent(Intent.ACTION_VIEW, wazeUri).apply {
                                        setPackage("com.waze")
                                    }
                                    try {
                                        context.startActivity(wazeIntent)
                                    } catch (_: ActivityNotFoundException) {
                                        val mapsUri = Uri.parse("google.navigation:q=$navLat,$navLon&mode=d")
                                        val mapsIntent = Intent(Intent.ACTION_VIEW, mapsUri).apply {
                                            setPackage("com.google.android.apps.maps")
                                        }
                                        try {
                                            context.startActivity(mapsIntent)
                                        } catch (_: ActivityNotFoundException) {
                                            Toast.makeText(context, "No hay apps de navegación", Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                },
                                modifier = Modifier.weight(1.05f).height(52.dp),
                                shape = C3Shapes.Pill,
                                contentPadding = PaddingValues(horizontal = 12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = BrandPrimary,
                                    contentColor = Color.White
                                )
                            ) {
                                Icon(Icons.Default.Navigation, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Iniciar ruta", fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                            }

                            if ((e.estado == "DESPACHADA" || e.estado == "COACCION") && !llegadaConfirmada) {
                                Button(
                                    onClick = { viewModel.confirmarLlegada(e.id) },
                                    enabled = !confirmandoLlegada,
                                    modifier = Modifier.weight(1f).height(52.dp),
                                    shape = C3Shapes.Pill,
                                    contentPadding = PaddingValues(horizontal = 12.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = WarningOrange,
                                        contentColor = BrandPrimary
                                    )
                                ) {
                                    if (confirmandoLlegada) {
                                        CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = BrandPrimary)
                                    } else {
                                        Text("Llegué al sitio", fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1)
                                    }
                                }
                            }
                        }

                        mensajeLlegada?.let { msg ->
                            Text(msg, color = WarningText, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                        }
                    }

                    // Banner de estado en sitio o terminal
                    when {
                        e.estado == "EN_SITIO" || (llegadaConfirmada && e.estado == "DESPACHADA") -> {
                            Surface(
                                shape = C3Shapes.Control,
                                color = if (isCoaccion) CoactionSoft else WarningAmberSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "Llegada confirmada · La central cerrará la emergencia.",
                                    color = if (isCoaccion) CoactionViolet else WarningText,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                                )
                            }
                        }
                        e.estado == "RESUELTA" -> {
                            Surface(
                                shape = C3Shapes.Control,
                                color = SuccessGreenSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "Emergencia resuelta",
                                    color = SuccessGreen,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                                )
                            }
                        }
                        e.estado == "CANCELADA" -> {
                            Surface(
                                shape = C3Shapes.Control,
                                color = SurfaceSubtle,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "Emergencia cancelada",
                                    color = StateCancelled,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                                )
                            }
                        }
                    }

                    // Evidencia de audio en barra píldora concéntrica (expandible)
                    AnimatedVisibility(visible = sheetExpanded && e.audioUrl != null) {
                        e.audioUrl?.let { url ->
                            Surface(
                                shape = C3Shapes.Pill,
                                color = SurfaceSubtle,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(start = 6.dp, end = 16.dp, top = 6.dp, bottom = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Surface(
                                        onClick = {
                                            if (isPlayingAudio) {
                                                audioPlayer?.stop()
                                                audioPlayer?.release()
                                                audioPlayer = null
                                                isPlayingAudio = false
                                            } else {
                                                audioPlayer = MediaPlayer().apply {
                                                    setDataSource(url)
                                                    setOnErrorListener { player, _, _ ->
                                                        player.release()
                                                        audioPlayer = null
                                                        isPlayingAudio = false
                                                        Toast.makeText(context, "No se pudo reproducir el audio", Toast.LENGTH_SHORT).show()
                                                        true
                                                    }
                                                    prepareAsync()
                                                    setOnPreparedListener {
                                                        start()
                                                        isPlayingAudio = true
                                                    }
                                                    setOnCompletionListener {
                                                        release()
                                                        isPlayingAudio = false
                                                    }
                                                }
                                            }
                                        },
                                        shape = CircleShape,
                                        color = if (isPlayingAudio) AlertRedSoft else SuccessGreenSoft,
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(
                                                imageVector = if (isPlayingAudio) Icons.Default.Stop else Icons.Default.PlayArrow,
                                                contentDescription = if (isPlayingAudio) "Detener evidencia de audio" else "Reproducir evidencia de audio",
                                                tint = if (isPlayingAudio) AlertRedText else SuccessGreen,
                                                modifier = Modifier.size(22.dp)
                                            )
                                        }
                                    }

                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Evidencia de audio",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontSize = 13.5.sp,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = if (isPlayingAudio) "Reproduciendo evidencia…" else "Respaldo capturado por la app",
                                            fontSize = 12.sp,
                                            color = TextSecondary
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
