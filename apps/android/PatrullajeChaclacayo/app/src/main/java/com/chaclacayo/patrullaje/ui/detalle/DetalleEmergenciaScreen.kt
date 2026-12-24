package com.chaclacayo.patrullaje.ui.detalle

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Place
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Warning
import com.chaclacayo.c3.core.map.AnimatedVehicleMarker
import com.chaclacayo.c3.core.theme.C3Shapes
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.google.android.gms.maps.model.BitmapDescriptorFactory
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
import com.chaclacayo.patrullaje.service.AlarmService
import com.chaclacayo.patrullaje.ui.util.MapMarkers
import com.chaclacayo.patrullaje.data.model.Emergencia
import com.chaclacayo.patrullaje.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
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

    val scaffoldState = rememberBottomSheetScaffoldState(
        bottomSheetState = rememberStandardBottomSheetState(
            initialValue = SheetValue.PartiallyExpanded
        )
    )

    val context = androidx.compose.ui.platform.LocalContext.current

    DisposableEffect(Unit) {
        onDispose {
            audioPlayer?.release()
        }
    }

    LaunchedEffect(emergenciaId) {
        AlarmService.stopAlarm(context)
    }

    val seguimientoFinalizado = emergencia?.estado in listOf("RESUELTA", "CANCELADA")

    val estadoColor = when {
        emergencia?.esCoaccion == true -> AlertRed
        else -> when (emergencia?.estado) {
            "PENDIENTE" -> AlertRed
            "DESPACHADA" -> WarningOrange
            "EN_SITIO" -> AccentBlue
            "RESUELTA" -> SuccessGreen
            "COACCION" -> AlertRed
            "CANCELADA" -> TextMuted
            else -> TextMuted
        }
    }

    fun getNextAction(): Pair<String, String>? {
        return when (emergencia?.estado) {
            "DESPACHADA" -> "Llegué al sitio" to "EN_SITIO"
            else -> null
        }
    }

    if (loading) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
    } else if (emergencia == null) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Emergencia no encontrada", color = Color.Gray)
        }
    } else {
        val e = emergencia!!
        
        BottomSheetScaffold(
            scaffoldState = scaffoldState,
            sheetPeekHeight = 220.dp,
            sheetContainerColor = SurfaceDark.copy(alpha = 0.98f),
            sheetShadowElevation = 16.dp,
            sheetShape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
            topBar = {
                TopAppBar(
                    title = {
                        Column {
                            Text("MISIÓN ACTIVA", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = Color.White)
                            Text("Central C3 Chaclacayo", fontSize = 12.sp, color = TextMuted)
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver", tint = Color.White)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Navy900.copy(alpha = 0.98f)
                    )
                )
            },
            sheetContent = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 560.dp)
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 24.dp, vertical = 8.dp)
                        .padding(bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    // Estado banner
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth(),
                        shape = C3Shapes.Control,
                        color = estadoColor.copy(alpha = 0.14f),
                        border = androidx.compose.foundation.BorderStroke(1.dp, estadoColor.copy(alpha = 0.35f))
                    ) {
                        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(if (e.esCoaccion || e.estado == "COACCION") Icons.Default.Warning else Icons.Default.CheckCircle, contentDescription = null, tint = estadoColor)
                            Spacer(Modifier.width(10.dp))
                            Column {
                              Text(
                                text = if (e.esCoaccion) "${e.estado.replace("_", " ")} · COACCIÓN"
                                    else e.estado.replace("_", " "),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = estadoColor
                              )
                            if (e.esCoaccion || e.estado == "COACCION") {
                                Text(
                                    "Operar con sigilo absoluto",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = AlertRed,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            }
                        }
                    }

                    // Info cards
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = SurfaceRaised),
                        shape = C3Shapes.Card,
                        border = androidx.compose.foundation.BorderStroke(1.dp, BorderDark)
                    ) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            if (e.vecinoNombre.isNotEmpty()) {
                                InfoRow("Vecino", e.vecinoNombre)
                            }
                            if (e.vecinoDni.isNotEmpty()) {
                                InfoRow("DNI", e.vecinoDni)
                            } else {
                                InfoRow("Vecino ID", e.vecinoId.take(12) + "...")
                            }
                            InfoRow("Hora de Alerta", java.text.SimpleDateFormat("dd/MM/yyyy HH:mm:ss", java.util.Locale("es", "PE")).format(java.util.Date(e.timestampMs)))
                            
                            if (e.audioUrl != null) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("Evidencia de audio", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                                    IconButton(
                                        onClick = {
                                            if (isPlayingAudio) {
                                                audioPlayer?.stop()
                                                audioPlayer?.release()
                                                audioPlayer = null
                                                isPlayingAudio = false
                                            } else {
                                                audioPlayer = MediaPlayer().apply {
                                                    setDataSource(e.audioUrl)
                                                    setOnErrorListener { player, _, _ ->
                                                        player.release()
                                                        audioPlayer = null
                                                        isPlayingAudio = false
                                                        android.widget.Toast.makeText(
                                                            context,
                                                            "No se pudo reproducir el audio",
                                                            android.widget.Toast.LENGTH_SHORT
                                                        ).show()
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
                                        modifier = Modifier.background(if (isPlayingAudio) AlertRed.copy(alpha=0.1f) else SuccessGreen.copy(alpha=0.1f), RoundedCornerShape(50))
                                    ) {
                                        Icon(
                                            imageVector = if (isPlayingAudio) Icons.Default.Stop else Icons.Default.PlayArrow,
                                            contentDescription = if (isPlayingAudio) "Detener audio" else "Reproducir audio",
                                            tint = if (isPlayingAudio) AlertRed else SuccessGreen
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Botón de Navegación
                    if (e.estado != "RESUELTA" && e.estado != "CANCELADA") {
                        Button(
                            onClick = {
                                val navLat = destinoLat ?: e.latitud
                                val navLon = destinoLon ?: e.longitud
                                val wazeUri = android.net.Uri.parse("waze://?ll=${navLat},${navLon}&navigate=yes")
                                val wazeIntent = android.content.Intent(android.content.Intent.ACTION_VIEW, wazeUri).apply {
                                    setPackage("com.waze")
                                }
                                try {
                                    context.startActivity(wazeIntent)
                                } catch (ex: android.content.ActivityNotFoundException) {
                                    val mapsUri = android.net.Uri.parse("google.navigation:q=${navLat},${navLon}&mode=d")
                                    val mapsIntent = android.content.Intent(android.content.Intent.ACTION_VIEW, mapsUri).apply {
                                        setPackage("com.google.android.apps.maps")
                                    }
                                    try {
                                        context.startActivity(mapsIntent)
                                    } catch (ex2: android.content.ActivityNotFoundException) {
                                        android.widget.Toast.makeText(context, "No hay apps de navegación", android.widget.Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            modifier = Modifier.fillMaxWidth().height(56.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = C3Cyan, contentColor = Navy900),
                            shape = C3Shapes.Control
                        ) {
                            Icon(Icons.Default.Place, contentDescription = "Navegar", modifier = Modifier.padding(end = 8.dp))
                            Text(
                                "Iniciar ruta",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    // Action button
                    val nextAction = getNextAction()
                    if (nextAction != null && !llegadaConfirmada) {
                        Button(
                            onClick = { viewModel.confirmarLlegada(e.id) },
                            enabled = !confirmandoLlegada,
                            modifier = Modifier.fillMaxWidth().height(56.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = WarningOrange
                            ),
                            shape = C3Shapes.Control
                        ) {
                            if (confirmandoLlegada) {
                                CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                                Spacer(Modifier.width(10.dp))
                            }
                            Text(
                                if (confirmandoLlegada) "Confirmando llegada…" else nextAction.first,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        mensajeLlegada?.let { Text(it, color = WarningOrange, fontSize = 13.sp) }
                    } else if (e.estado == "EN_SITIO" || (llegadaConfirmada && e.estado == "DESPACHADA")) {
                        Box(
                            Modifier.fillMaxWidth().background(AccentBlue.copy(alpha = 0.12f), C3Shapes.Control).padding(16.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Llegada confirmada. La central cerrará la emergencia.", color = AccentBlue, fontWeight = FontWeight.Bold)
                        }
                    } else if (e.estado == "RESUELTA") {
                        Box(
                            Modifier.fillMaxWidth().background(SuccessGreen.copy(alpha = 0.1f), RoundedCornerShape(12.dp)).padding(16.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Emergencia resuelta", color = SuccessGreen, fontWeight = FontWeight.Bold)
                        }
                    } else if (e.estado == "CANCELADA") {
                        Box(
                            Modifier.fillMaxWidth().background(Color.Gray.copy(alpha = 0.1f), RoundedCornerShape(12.dp)).padding(16.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Emergencia cancelada", color = TextMuted, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        ) { paddingValues ->
            // Fondo de pantalla Completo: El Mapa Táctico de Google Maps
            val patrullaPos = if (myLat != null && myLon != null) LatLng(myLat!!, myLon!!) else null
            val emergenciaPos = LatLng(destinoLat ?: e.latitud, destinoLon ?: e.longitud)
            val cameraPositionState = rememberCameraPositionState {
                position = CameraPosition.fromLatLngZoom(emergenciaPos, 16f)
            }
            
            // ── Cámara Adaptativa (como Uber) ──────────────────────────────
            // Cuando tenemos la posición real del patrullero, encuadramos ambos puntos
            var recenter by remember { mutableStateOf(0) }
            LaunchedEffect(emergenciaId, patrullaPos != null, recenter) {
                if (patrullaPos != null) {
                    try {
                        val bounds = LatLngBounds.builder()
                            .include(patrullaPos)
                            .include(emergenciaPos)
                            .build()
                        // Padding 120dp para que no queden tapados por el BottomSheet
                        cameraPositionState.animate(
                            update = com.google.android.gms.maps.CameraUpdateFactory
                                .newLatLngBounds(bounds, 120)
                        )
                    } catch (ex: Exception) {
                        // Fallback si los puntos son idénticos
                        cameraPositionState.animate(
                            update = com.google.android.gms.maps.CameraUpdateFactory
                                .newLatLngZoom(emergenciaPos, 16f)
                        )
                    }
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
            ) {
                GoogleMap(
                    modifier = Modifier.fillMaxSize(),
                    cameraPositionState = cameraPositionState,
                    properties = MapProperties(isMyLocationEnabled = false, mapType = MapType.NORMAL),
                    uiSettings = MapUiSettings(zoomControlsEnabled = false)
                ) {
                    val patrolIcon = remember(context, e.tipo) {
                        val iconRes = when(e.tipo) {
                            "BOMBEROS" -> com.chaclacayo.patrullaje.R.drawable.bomberos
                            "SALUD" -> com.chaclacayo.patrullaje.R.drawable.ambulancia
                            else -> com.chaclacayo.patrullaje.R.drawable.patrulla_v3
                        }
                        val bitmap = android.graphics.BitmapFactory.decodeResource(context.resources, iconRes)
                        val aspectRatio = bitmap.width.toFloat() / bitmap.height.toFloat()
                        val targetHeight = 140
                        val targetWidth = (targetHeight * aspectRatio).toInt()
                        val scaled = android.graphics.Bitmap.createScaledBitmap(bitmap, targetWidth, targetHeight, false)
                        BitmapDescriptorFactory.fromBitmap(scaled)
                    }
                    if (patrullaPos != null && !seguimientoFinalizado) {
                        AnimatedVehicleMarker(
                            position = patrullaPos,
                            timestamp = positionTime,
                            heading = heading,
                            route = routePoints,
                            iconOffset = if (e.tipo == "SALUD" || e.tipo == "BOMBEROS") 0f else 180f,
                            title = "Mi Patrulla",
                            icon = patrolIcon
                        )
                    }
                    Marker(
                        state = MarkerState(position = emergenciaPos),
                        title = "Emergencia",
                        icon = MapMarkers.createSOSMarker()
                    )
                    if (routePoints.isNotEmpty() && !seguimientoFinalizado) {
                        Polyline(
                            points = routePoints,
                            color = Color(0xFF00BFFF),
                            width = 12f
                        )
                    }
                }
                FilledTonalButton(
                    onClick = { recenter++ },
                    modifier = Modifier.align(Alignment.TopEnd).padding(top = 64.dp, end = 12.dp)
                ) { Text("Centrar") }
                if (e.estado == "DESPACHADA" || e.estado == "COACCION") {
                    Surface(
                        modifier = Modifier.align(Alignment.TopCenter).padding(top = 12.dp),
                        color = Navy900.copy(alpha = 0.92f),
                        shape = RoundedCornerShape(18.dp)
                    ) {
                        Text(
                            text = when {
                                routeAvailable && etaMinutos != null -> "Ruta activa · ETA ${etaMinutos} min"
                                patrullaPos == null -> "Obteniendo posición GPS de la unidad…"
                                else -> "Calculando ruta vial…"
                            },
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp),
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = TextMuted, fontSize = 13.sp, fontWeight = FontWeight.Medium)
        Text(value, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold)
    }
}
