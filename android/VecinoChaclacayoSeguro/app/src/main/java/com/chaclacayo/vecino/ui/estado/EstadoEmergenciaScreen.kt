package com.chaclacayo.vecino.ui.estado

import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.TextUnit
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState
import com.google.maps.android.compose.Polyline
import com.google.maps.android.compose.rememberCameraPositionState
import com.chaclacayo.vecino.ui.theme.*
import com.chaclacayo.vecino.ui.map.AnimatedVehicleMarker
import kotlinx.coroutines.delay

@Composable
fun EstadoEmergenciaScreen(emergenciaId: String) {
    var estado by remember { mutableStateOf("PENDIENTE") }
    var patrullaId by remember { mutableStateOf<String?>(null) }
    var tieneAudio by remember { mutableStateOf(false) }
    var etaMinutos by remember { mutableStateOf<Int?>(null) }
    var tipo by remember { mutableStateOf("SOS") }
    var esCoaccion by remember { mutableStateOf(false) }
    
    // Coordenadas
    var emergenciaLat by remember { mutableStateOf<Double?>(null) }
    var emergenciaLng by remember { mutableStateOf<Double?>(null) }
    var patrullaLat by remember { mutableStateOf<Double?>(null) }
    var patrullaLng by remember { mutableStateOf<Double?>(null) }
    var distanciaMts by remember { mutableStateOf<Float?>(null) }
    var progresoPct by remember { mutableStateOf<Int?>(null) }
    var rutaDisponible by remember { mutableStateOf(false) }
    var routePoints by remember { mutableStateOf<List<LatLng>>(emptyList()) }
    var positionTime by remember(emergenciaId) { mutableStateOf(0L) }
    var positionUnit by remember(emergenciaId) { mutableStateOf<String?>(null) }
    var heading by remember { mutableStateOf<Float?>(null) }
    var connected by remember { mutableStateOf(false) }
    var trackingDenied by remember { mutableStateOf(false) }
    var serverOffset by remember { mutableStateOf(0L) }
    var clockNow by remember { mutableStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { clockNow = System.currentTimeMillis(); delay(1_000) } }
    DisposableEffect(Unit) {
        val database = FirebaseDatabase.getInstance()
        val connectionRef = database.getReference(".info/connected")
        val offsetRef = database.getReference(".info/serverTimeOffset")
        val connectionListener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) { connected = snapshot.getValue(Boolean::class.java) == true }
            override fun onCancelled(error: DatabaseError) { connected = false }
        }
        val offsetListener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) { serverOffset = snapshot.getValue(Long::class.java) ?: 0L }
            override fun onCancelled(error: DatabaseError) = Unit
        }
        connectionRef.addValueEventListener(connectionListener)
        offsetRef.addValueEventListener(offsetListener)
        onDispose {
            connectionRef.removeEventListener(connectionListener)
            offsetRef.removeEventListener(offsetListener)
        }
    }
    val positionAge = clockNow + serverOffset - positionTime
    val activeTracking = estado != "RESUELTA" && estado != "CANCELADA"
    val positionFresh = connected && !trackingDenied && positionTime > 0 && positionAge in -5_000L..20_000L
        && positionUnit == patrullaId && activeTracking
    
    // Datos del patrullero
    var patrullaNombre by remember { mutableStateOf<String?>(null) }
    var patrullaPlaca by remember { mutableStateOf<String?>(null) }
    var patrullaTelefono by remember { mutableStateOf<String?>(null) }

    val firestore = FirebaseFirestore.getInstance()
    val context = androidx.compose.ui.platform.LocalContext.current

    // 1. Escuchar la Emergencia
    DisposableEffect(emergenciaId) {
        val listener: ListenerRegistration = firestore.collection("emergencias")
            .document(emergenciaId)
            .addSnapshotListener { snapshot, _ ->
                if (snapshot != null && snapshot.exists()) {
                    estado = snapshot.getString("estado") ?: "PENDIENTE"
                    patrullaId = snapshot.getString("patrullaAsignadaId")
                    tieneAudio = snapshot.get("audioUrl") != null
                    etaMinutos = snapshot.getLong("etaMinutos")?.toInt()
                    tipo = snapshot.getString("tipo") ?: "SOS"
                    esCoaccion = snapshot.getBoolean("esCoaccion") == true
                        || snapshot.getString("estado") == "COACCION"

                    val unidadAsignada = snapshot.get("unidadAsignada") as? Map<*, *>
                    patrullaNombre = unidadAsignada?.get("nombre") as? String
                    patrullaPlaca = unidadAsignada?.get("placa") as? String
                    patrullaTelefono = unidadAsignada?.get("telefono") as? String
                    
                    emergenciaLat = snapshot.getDouble("latitud")
                    emergenciaLng = snapshot.getDouble("longitud")
                }
            }
        onDispose { listener.remove() }
    }

    // 2. Escuchar exclusivamente el despacho de esta emergencia. Este nodo es
    // calculado por backend y sus reglas solo permiten leer al vecino propietario,
    // a la unidad asignada y a la central.
    DisposableEffect(emergenciaId, activeTracking) {
        if (!activeTracking) return@DisposableEffect onDispose {}
        val ref = FirebaseDatabase.getInstance().getReference("tracking/despachos").child(emergenciaId)
        val retryHandler = Handler(Looper.getMainLooper())
        var disposed = false
        var retryAttempts = 0
        lateinit var listener: ValueEventListener
        lateinit var retry: Runnable
        retry = Runnable {
            if (!disposed) {
                ref.addValueEventListener(listener)
            }
        }
        listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                retryAttempts = 0
                trackingDenied = false
                if (!snapshot.exists()) {
                    positionTime = 0L
                    positionUnit = null
                    patrullaLat = null
                    patrullaLng = null
                    distanciaMts = null
                    progresoPct = null
                    rutaDisponible = false
                    routePoints = emptyList()
                    return
                }
                val live = snapshot.child("posicion")
                val unit = snapshot.child("patrullaId").getValue(String::class.java)
                val time = live.child("timestamp").getValue(Long::class.java)
                    ?: snapshot.child("ubicacionPatrullaEnMs").getValue(Long::class.java) ?: 0L
                if (unit != positionUnit || time >= positionTime) {
                    positionTime = time
                    positionUnit = unit
                    heading = live.child("rumbo").getValue(Double::class.java)?.toFloat()
                    patrullaLat = live.child("latitud").getValue(Double::class.java)
                        ?: snapshot.child("patrullaLatitud").getValue(Double::class.java)
                    patrullaLng = live.child("longitud").getValue(Double::class.java)
                        ?: snapshot.child("patrullaLongitud").getValue(Double::class.java)
                }
                snapshot.child("destinoLatitud").getValue(Double::class.java)?.let { emergenciaLat = it }
                snapshot.child("destinoLongitud").getValue(Double::class.java)?.let { emergenciaLng = it }
                distanciaMts = snapshot.child("distanciaMetros").getValue(Long::class.java)?.toFloat()
                etaMinutos = snapshot.child("etaMinutos").getValue(Long::class.java)?.toInt()
                progresoPct = snapshot.child("progresoPct").getValue(Long::class.java)?.toInt()
                rutaDisponible = snapshot.child("rutaDisponible").getValue(Boolean::class.java) == true
                val encoded = snapshot.child("polyline").getValue(String::class.java).orEmpty()
                routePoints = if (encoded.isNotBlank()) decodePolyline(encoded) else emptyList()
            }
            override fun onCancelled(error: DatabaseError) {
                trackingDenied = true
                rutaDisponible = false
                routePoints = emptyList()
                if (!disposed) {
                    retryAttempts += 1
                    retryHandler.postDelayed(retry, (retryAttempts * 2_000L).coerceAtMost(30_000L))
                }
            }
        }
        ref.addValueEventListener(listener)
        onDispose {
            disposed = true
            retryHandler.removeCallbacks(retry)
            ref.removeEventListener(listener)
        }
    }

    val typeName = when(tipo) {
        "BOMBEROS" -> "Una unidad de bomberos"
        "SALUD" -> "Una ambulancia"
        else -> "Un oficial"
    }

    val (statusColor, statusText) = when {
        esCoaccion && estado == "DESPACHADA" ->
            CoactionViolet to "Asistencia prioritaria en camino"
        estado == "PENDIENTE_SIN_UNIDAD" ->
            WarningOrange to "Servicio notificado · sin unidad disponible"
        estado == "ESCALADA" -> CoactionViolet to "Caso escalado a central de apoyo"
        estado == "PENDIENTE" -> AlertRed to "Buscando unidad disponible"
        estado == "DESPACHADA" -> PoliceGradientStart to "$typeName en camino"
        estado == "EN_LUGAR" || estado == "EN_SITIO" -> PoliceGradientStart to "$typeName en tu ubicación"
        estado == "RESUELTA" -> SuccessGreen to "Atención finalizada"
        estado == "CANCELADA" -> TextSecondary to "Atención cancelada"
        estado == "COACCION" -> CoactionViolet to "Alerta prioritaria activa"
        else -> TextSecondary to estado.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() }
    }
    val statusIcon = when {
        esCoaccion -> Icons.Default.SupportAgent
        else -> when (estado) {
        "DESPACHADA" -> Icons.Default.DirectionsCar
        "EN_LUGAR", "EN_SITIO" -> Icons.Default.LocationOn
        "RESUELTA" -> Icons.Default.Verified
        "ESCALADA" -> Icons.Default.SupportAgent
        else -> Icons.Default.Schedule
        }
    }

    val cameraPositionState = rememberCameraPositionState()

    // Control dinámico de la cámara del mapa
    var recenter by remember { mutableStateOf(0) }
    LaunchedEffect(emergenciaId, patrullaId, emergenciaLat != null, patrullaLat != null, recenter) {
        val eLat = emergenciaLat
        val eLng = emergenciaLng
        val pLat = patrullaLat
        val pLng = patrullaLng

        if (eLat != null && eLng != null) {
            val isZero = eLat == 0.0 && eLng == 0.0
            
            if (pLat != null && pLng != null) {
                // Enfocar ambos puntos o solo patrullero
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
                } catch (e: Exception) {
                    cameraPositionState.animate(
                        CameraUpdateFactory.newLatLngZoom(LatLng(pLat, pLng), 16f)
                    )
                }
            } else {
                distanciaMts = null
                // Solo enfocar la emergencia si no hay patrulla, a menos que sea 0.0
                if (!isZero) {
                    cameraPositionState.position = CameraPosition.fromLatLngZoom(LatLng(eLat, eLng), 16f)
                } else {
                    // Centro de Chaclacayo por defecto si no hay GPS
                    cameraPositionState.position = CameraPosition.fromLatLngZoom(LatLng(-11.9765, -76.7725), 13f)
                }
            }
        }
    }

    var isFullScreenMap by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundLight)
    ) {
        // --- SECCIÓN DEL MAPA (Fullscreen Z-Index 0) ---
        if (emergenciaLat != null && emergenciaLng != null) {
            GoogleMap(
                modifier = Modifier.fillMaxSize(),
                cameraPositionState = cameraPositionState,
                uiSettings = MapUiSettings(
                    zoomControlsEnabled = false,
                    compassEnabled = false,
                    myLocationButtonEnabled = false
                )
            ) {
                // Marcador de la Emergencia
                if (emergenciaLat != 0.0 && emergenciaLng != 0.0) {
                    Marker(
                        state = MarkerState(position = LatLng(emergenciaLat!!, emergenciaLng!!)),
                        title = "Mi Ubicación",
                        icon = BitmapDescriptorFactory.defaultMarker(BitmapDescriptorFactory.HUE_RED)
                    )
                }
                
                // Marcador del Patrullero
                if (patrullaLat != null && patrullaLng != null && positionUnit == patrullaId && activeTracking) {
                    val patrolContext = androidx.compose.ui.platform.LocalContext.current
                    val patrolIcon = remember(patrolContext, tipo) {
                        val iconRes = when(tipo) {
                            "BOMBEROS" -> com.chaclacayo.vecino.R.drawable.bomberos
                            "SALUD" -> com.chaclacayo.vecino.R.drawable.ambulancia
                            else -> com.chaclacayo.vecino.R.drawable.patrulla_v3
                        }
                        val bitmap = android.graphics.BitmapFactory.decodeResource(patrolContext.resources, iconRes)
                        val aspectRatio = bitmap.width.toFloat() / bitmap.height.toFloat()
                        val targetHeight = 140
                        val targetWidth = (targetHeight * aspectRatio).toInt()
                        val scaled = android.graphics.Bitmap.createScaledBitmap(bitmap, targetWidth, targetHeight, false)
                        BitmapDescriptorFactory.fromBitmap(scaled)
                    }
                    key(positionUnit) { AnimatedVehicleMarker(
                        position = LatLng(patrullaLat!!, patrullaLng!!),
                        timestamp = positionTime,
                        heading = heading,
                        route = routePoints,
                        fresh = positionFresh,
                        iconOffset = if (tipo == "SALUD" || tipo == "BOMBEROS") 0f else 180f,
                        title = "Unidad Asignada",
                        icon = patrolIcon
                    ) }
                }
                if (routePoints.isNotEmpty() && positionUnit == patrullaId && activeTracking) {
                    Polyline(
                        points = routePoints,
                        color = PrimaryBlue,
                        width = 12f
                    )
                }
            }
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = com.chaclacayo.vecino.ui.theme.PrimaryBlue)
            }
        }

        // Burbuja de estado flotante (Top Center)
        if (!isFullScreenMap && emergenciaLat != null) {
            Box(
                modifier = Modifier
                    .padding(top = 40.dp)
                    .align(Alignment.TopCenter)
                    .background(White.copy(alpha = 0.94f), RoundedCornerShape(24.dp))
                    .border(1.dp, statusColor.copy(alpha = 0.25f), RoundedCornerShape(24.dp))
                    .padding(horizontal = 16.dp, vertical = 10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(statusIcon, contentDescription = null, tint = statusColor, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = statusText,
                        color = statusColor,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp
                    )
                }
            }
        }

        Column(Modifier.align(Alignment.TopEnd).padding(top = 100.dp, end = 12.dp), horizontalAlignment = Alignment.End) {
            if (patrullaId != null && activeTracking) {
                Surface(color = White.copy(alpha = 0.96f), shape = RoundedCornerShape(12.dp)) {
                    Text(
                        when {
                            !connected -> "Sin conexión · última posición conocida"
                            trackingDenied -> "Reconectando seguimiento…"
                            positionFresh -> "Ubicación actualizada hace ${positionAge.coerceAtLeast(0) / 1000} s"
                            positionTime == 0L -> "Esperando señal GPS de la unidad"
                            else -> "Señal atrasada · última posición conocida"
                        }, Modifier.padding(10.dp), color = if (positionFresh) PrimaryBlue else WarningOrange,
                        fontSize = 12.sp
                    )
                }
            }
            FilledTonalButton(onClick = { recenter++ }) { Text("Centrar mapa") }
        }

        // Botón para salir del modo pantalla completa
        androidx.compose.animation.AnimatedVisibility(
            visible = isFullScreenMap,
            enter = androidx.compose.animation.fadeIn(),
            exit = androidx.compose.animation.fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 32.dp)
        ) {
            Button(
                onClick = { isFullScreenMap = false },
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                shape = CircleShape
            ) {
                Text("Volver a detalles", fontWeight = FontWeight.Bold)
            }
        }

        // --- SECCIÓN DE INFORMACIÓN (Bottom Card) ---
        androidx.compose.animation.AnimatedVisibility(
            visible = !isFullScreenMap,
            enter = androidx.compose.animation.slideInVertically(initialOffsetY = { it }) + androidx.compose.animation.fadeIn(),
            exit = androidx.compose.animation.slideOutVertically(targetOffsetY = { it }) + androidx.compose.animation.fadeOut(),
            modifier = Modifier.align(Alignment.BottomCenter)
        ) {
            TarjetaEstadoEmergencia(
                estado = estado,
                tipo = tipo,
                distanciaMts = if (positionFresh) distanciaMts else null,
                etaMinutos = if (positionFresh && rutaDisponible) etaMinutos else null,
                progresoPct = if (positionFresh && rutaDisponible) progresoPct else null,
                rutaDisponible = rutaDisponible && positionFresh,
                patrullaNombre = patrullaNombre,
                patrullaId = patrullaId,
                patrullaPlaca = patrullaPlaca,
                onVerRutaClick = { isFullScreenMap = true }
            )
        }
    }
}

@Composable
fun TarjetaEstadoEmergencia(
    estado: String,
    tipo: String,
    distanciaMts: Float?,
    etaMinutos: Int?,
    progresoPct: Int?,
    rutaDisponible: Boolean,
    patrullaNombre: String?,
    patrullaId: String?,
    patrullaPlaca: String?,
    onVerRutaClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp)
            .padding(bottom = 8.dp)
            .clickable(
                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                indication = null
            ) {},
        shape = C3Shapes.Panel,
        color = White.copy(alpha = 0.96f),
        border = androidx.compose.foundation.BorderStroke(1.dp, BorderColor),
        shadowElevation = 6.dp
    ) {
        Column(
            modifier = Modifier.padding(20.dp)
        ) {
            if (estado == "PENDIENTE") {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth().padding(bottom = 16.dp), color = PrimaryBlue)
                Text(text = "Buscando unidad disponible", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                Text(text = "La central ya recibió tu alerta.", fontSize = 13.sp, color = TextSecondary)
                Spacer(modifier = Modifier.height(16.dp))
            } else {
                // --- TOP SECTION: Texts & Progress ---
                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "C3 CHACLACAYO · SEGUIMIENTO",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = when (estado) {
                            "DESPACHADA" -> "Unidad en camino"
                            "EN_LUGAR", "EN_SITIO" -> "Unidad en tu ubicación"
                            "RESUELTA" -> "Atención finalizada"
                            "PENDIENTE_SIN_UNIDAD" -> "Alerta recibida"
                            "ESCALADA" -> "Central de apoyo notificada"
                            else -> "Seguimiento de alerta"
                        },
                        fontSize = 22.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = PrimaryBlue,
                        maxLines = 1,
                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(1.dp))
                    
                    if (estado == "RESUELTA") {
                        Text(
                            text = "Atención finalizada con éxito",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFF4CAF50), // Verde de éxito
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "El oficial ha reportado la novedad.",
                            fontSize = 12.sp,
                            color = TextSecondary,
                            lineHeight = 16.sp,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                    } else if (estado == "EN_LUGAR" || estado == "EN_SITIO") {
                        Text(
                            text = "La unidad llegó al destino",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = PoliceGradientStart,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "El oficial se encuentra en su ubicación.",
                            fontSize = 12.sp,
                            color = TextSecondary,
                            lineHeight = 16.sp,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                    } else if (estado == "PENDIENTE_SIN_UNIDAD" || estado == "ESCALADA") {
                        Text(
                            text = if (estado == "ESCALADA") "Caso escalado" else "Sin unidad disponible por el momento",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (estado == "ESCALADA") CoactionViolet else WarningOrange
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (estado == "ESCALADA")
                                "La central de apoyo ya fue notificada. Mantén el teléfono disponible."
                            else
                                "Tu alerta continúa activa y la central está buscando una unidad.",
                            fontSize = 13.sp,
                            color = TextSecondary,
                            lineHeight = 18.sp
                        )
                    } else {
                        Text(
                            text = etaMinutos?.let { "Llega en aprox. ${it.coerceAtLeast(1)} min" }
                                ?: "Calculando tiempo de llegada…",
                            fontSize = 22.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = FireGradientStart,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        
                        val typeName = when(tipo) {
                            "BOMBEROS" -> "Una unidad de bomberos"
                            "SALUD" -> "Una ambulancia"
                            else -> "Un oficial"
                        }
                        Text(
                            text = if (rutaDisponible)
                                "$typeName se aproxima por la ruta vial mostrada."
                            else
                                "Esperando una ruta vial actualizada para $typeName.",
                            fontSize = 12.sp, // Mejor legibilidad
                            color = TextSecondary,
                            lineHeight = 16.sp,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                        
                        Spacer(modifier = Modifier.height(16.dp)) // Más respiro debajo del texto
                        
                        // --- Progress Bar ---
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            val percent = progresoPct?.coerceIn(0, 99)
                            Text(
                                percent?.let { "$it% del trayecto" } ?: "Sincronizando recorrido…",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = PoliceGradientStart
                            )
                            Spacer(modifier = Modifier.height(1.dp))
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                                // Icono del Auto (Círculo Azul)
                                Box(
                                    modifier = Modifier
                                        .size(25.dp)
                                        .clip(CircleShape)
                                        .background(PoliceGradientStart),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Default.DirectionsCar, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                                }
                                
                                // Barra de progreso con gradiente
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(8.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFFE5E7EB)) // Gris claro de fondo
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxHeight()
                                            .fillMaxWidth(fraction = (percent ?: 0) / 100f)
                                            .clip(CircleShape)
                                            .background(
                                                brush = androidx.compose.ui.graphics.Brush.horizontalGradient(
                                                    colors = listOf(PoliceGradientStart, C3Cyan)
                                                )
                                            )
                                    )
                                }
                                
                                // Icono de Pin (Círculo Naranja/Rojo)
                                Box(
                                    modifier = Modifier
                                        .size(25.dp)
                                        .clip(CircleShape)
                                        .background(AlertRed),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Default.LocationOn, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                                }
                            }
                            
                            Spacer(modifier = Modifier.height(6.dp)) // Más respiro debajo de los iconos
                            
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("Unidad", fontSize = 11.sp, color = TextSecondary, maxLines = 1)
                                Text("Mi ubicación", fontSize = 11.sp, color = TextSecondary, maxLines = 1)
                            }
                        }
                    }
                }
                
                Spacer(modifier = Modifier.height(12.dp))
                Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(BorderColor))
                Spacer(modifier = Modifier.height(12.dp))
                
                Column(modifier = Modifier.fillMaxWidth()) {
                    if (patrullaId != null || patrullaNombre != null || patrullaPlaca != null) {
                        Text("UNIDAD ASIGNADA", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondary)
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                            Box(
                                modifier = Modifier.size(52.dp).clip(RoundedCornerShape(12.dp)).background(C3CyanSoft),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Default.Person, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(28.dp))
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    patrullaNombre ?: "Unidad asignada",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary,
                                    maxLines = 1,
                                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                )
                                Text(
                                    when (tipo) {
                                        "BOMBEROS" -> "Unidad de bomberos"
                                        "SALUD" -> "Unidad médica"
                                        else -> "Unidad de seguridad ciudadana"
                                    },
                                    fontSize = 12.sp,
                                    color = TextSecondary
                                )
                                if (!patrullaPlaca.isNullOrBlank()) {
                                    Text("Placa: $patrullaPlaca", fontSize = 12.sp, color = TextSecondary)
                                }
                            }
                        }
                    } else {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Schedule, contentDescription = null, tint = WarningOrange)
                            Spacer(Modifier.width(10.dp))
                            Text("La central está gestionando la unidad de atención.", color = TextSecondary, fontSize = 13.sp)
                        }
                    }

                    Spacer(modifier = Modifier.height(20.dp))
                    Button(
                        onClick = onVerRutaClick,
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = C3Shapes.Control,
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        Text("Ver mapa completo", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = White)
                    }
                }
            }
        }
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFE0E0E0)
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
            patrullaNombre = "Unidad de demostración",
            patrullaId = "demo",
            patrullaPlaca = "ABC-123",
            onVerRutaClick = {}
        )
    }
}

private fun decodePolyline(encoded: String): List<LatLng> {
    val points = ArrayList<LatLng>()
    var index = 0
    var lat = 0
    var lng = 0
    while (index < encoded.length) {
        var shift = 0
        var result = 0
        var value: Int
        do {
            if (index >= encoded.length || shift > 30) return emptyList()
            value = encoded[index++].code - 63
            result = result or ((value and 0x1f) shl shift)
            shift += 5
        } while (value >= 0x20)
        lat += if ((result and 1) != 0) (result shr 1).inv() else result shr 1

        shift = 0
        result = 0
        do {
            if (index >= encoded.length || shift > 30) return emptyList()
            value = encoded[index++].code - 63
            result = result or ((value and 0x1f) shl shift)
            shift += 5
        } while (value >= 0x20)
        lng += if ((result and 1) != 0) (result shr 1).inv() else result shr 1
        points += LatLng(lat / 1E5, lng / 1E5)
    }
    return points
}

@Composable
fun AutoSizeText(
    text: String,
    maxFontSize: TextUnit,
    color: Color = Color.Unspecified,
    fontWeight: FontWeight? = null,
    modifier: Modifier = Modifier
) {
    var fontSize by remember { mutableStateOf(maxFontSize) }
    var readyToDraw by remember { mutableStateOf(false) }

    Text(
        text = text,
        color = color,
        modifier = modifier.drawWithContent {
            if (readyToDraw) drawContent()
        },
        fontSize = fontSize,
        fontWeight = fontWeight,
        maxLines = 1,
        softWrap = false,
        onTextLayout = { textLayoutResult ->
            if (textLayoutResult.didOverflowWidth) {
                fontSize *= 0.9f
            } else {
                readyToDraw = true
            }
        }
    )
}
