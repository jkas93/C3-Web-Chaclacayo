package com.chaclacayo.vecino.ui.home

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.navigation.NavController
import com.chaclacayo.c3.core.R as CoreR
import com.chaclacayo.vecino.R
import com.chaclacayo.vecino.data.model.TipoEmergencia
import com.chaclacayo.vecino.ui.components.C3HeroSosSurface
import com.chaclacayo.vecino.ui.components.C3PrimaryButton
import com.chaclacayo.vecino.ui.components.C3SosSurface
import com.chaclacayo.vecino.ui.components.OfflineBanner
import com.chaclacayo.vecino.ui.theme.AlertRed
import com.chaclacayo.vecino.ui.theme.AlertRedSoft
import com.chaclacayo.vecino.ui.theme.AlertRedText
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.C3TabularNumberStyle
import com.chaclacayo.vecino.ui.theme.ServiceFire
import com.chaclacayo.vecino.ui.theme.ServiceHealth
import com.chaclacayo.vecino.ui.theme.SuccessGreen
import com.chaclacayo.vecino.ui.theme.SuccessGreenSoft
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary
import com.chaclacayo.vecino.ui.theme.WarningAmberSoft
import com.chaclacayo.vecino.ui.theme.WarningText

private data class ServicioConfig(
    val tipo: TipoEmergencia,
    val label: String,
    val shortCode: String,
    val iconResId: Int,
    val accentColor: Color,
    val description: String
)

private val POLICE_SERVICE = ServicioConfig(
    tipo = TipoEmergencia.POLICIA,
    label = "Policía y Serenazgo",
    shortCode = "PRIORIDAD C3",
    iconResId = CoreR.drawable.ic_c3_service_police,
    accentColor = AlertRed,
    description = "Robo, violencia, persona sospechosa o intervención inmediata de patrullaje municipal."
)

private val SECONDARY_SERVICES = listOf(
    ServicioConfig(
        tipo = TipoEmergencia.SALUD,
        label = "Urgencia médica",
        shortCode = "SAMU · 106",
        iconResId = CoreR.drawable.ic_c3_service_health,
        accentColor = ServiceHealth,
        description = "Desmayo, trauma o accidente vial."
    ),
    ServicioConfig(
        tipo = TipoEmergencia.BOMBEROS,
        label = "Bomberos",
        shortCode = "CGBVP · 116",
        iconResId = CoreR.drawable.ic_c3_service_fire,
        accentColor = ServiceFire,
        description = "Incendio, fuga de gas o rescate."
    )
)

@Composable
fun HomeScreen(
    navController: NavController,
    viewModel: HomeViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    var hasPermission by remember { mutableStateOf(false) }
    var selectedServicio by remember { mutableStateOf<ServicioConfig?>(null) }
    var showConfirmDialog by remember { mutableStateOf(false) }
    var showBackgroundPermissionDialog by remember { mutableStateOf(false) }

    val navegarId by viewModel.navegarEmergenciaId.collectAsState()
    val activeEmergencia by viewModel.activeEmergencia.collectAsState()
    val sendingTipo by viewModel.sendingTipo.collectAsState()

    LaunchedEffect(navegarId) {
        navegarId?.let { id ->
            navController.navigate("estado/$id")
            viewModel.clearNavigation()
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val fineLocation = permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true
        val recordAudio = permissions[Manifest.permission.RECORD_AUDIO] == true
        val notifications = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions[Manifest.permission.POST_NOTIFICATIONS] == true
        } else true
        hasPermission = fineLocation && recordAudio && notifications
    }

    val backgroundLocationLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {}

    LaunchedEffect(Unit) {
        val permissions = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.RECORD_AUDIO
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        permissionLauncher.launch(permissions.toTypedArray())
    }

    LaunchedEffect(hasPermission) {
        if (hasPermission && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val bgPermission = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION)
            if (bgPermission != PackageManager.PERMISSION_GRANTED) {
                showBackgroundPermissionDialog = true
            }
        }
    }

    if (showBackgroundPermissionDialog) {
        AlertDialog(
            onDismissRequest = { showBackgroundPermissionDialog = false },
            containerColor = SurfaceCard,
            title = { Text("Ubicación en segundo plano", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                Text(
                    "Para mantener el seguimiento durante una emergencia o en Modo Sigilo, selecciona \"Permitir todo el tiempo\" en la siguiente pantalla.",
                    color = TextSecondary
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showBackgroundPermissionDialog = false
                        backgroundLocationLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = BrandInkOnPrimary)
                ) {
                    Text("Continuar")
                }
            }
        )
    }

    if (showConfirmDialog && selectedServicio != null) {
        val servicio = selectedServicio!!
        AlertDialog(
            onDismissRequest = {
                showConfirmDialog = false
                selectedServicio = null
            },
            containerColor = SurfaceCard,
            title = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(
                        shape = C3Shapes.Small,
                        color = AlertRedSoft,
                        modifier = Modifier.size(38.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Outlined.WarningAmber,
                                contentDescription = null,
                                tint = AlertRedText,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = "Confirmar · ${servicio.label}",
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary,
                        fontSize = 17.sp
                    )
                }
            },
            text = {
                Text(
                    text = "Se notificará de inmediato a Central C3 con tu ubicación GPS actual y respaldo ambiental encriptado.",
                    color = TextSecondary,
                    fontSize = 13.5.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        showConfirmDialog = false
                        viewModel.sendSos(context, servicio.tipo)
                    },
                    shape = C3Shapes.Control,
                    colors = ButtonDefaults.buttonColors(containerColor = AlertRed, contentColor = BrandInkOnPrimary)
                ) {
                    Text("Enviar alerta ahora", fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    showConfirmDialog = false
                    selectedServicio = null
                }) {
                    Text("Cancelar", color = TextSecondary)
                }
            }
        )
    }

    fun handleServiceClick(config: ServicioConfig) {
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        if (!hasPermission) {
            Toast.makeText(context, "Se requieren permisos de GPS y Audio", Toast.LENGTH_LONG).show()
            return
        }
        selectedServicio = config
        showConfirmDialog = true
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        OfflineBanner()

        // 1. Cabecera Ejecutiva
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(id = R.drawable.ic_vecino_c3_mark),
                    contentDescription = "Central C3 Chaclacayo",
                    modifier = Modifier.size(38.dp)
                )
                Spacer(Modifier.width(10.dp))
                Column {
                    Text(
                        text = "CHACLACAYO · CENTRAL C3",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                    Text(
                        text = "Despacho Ciudadano",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                }
            }

            Surface(
                onClick = { navController.navigate("perfil") },
                shape = C3Shapes.Control,
                color = SurfaceCard,
                border = BorderStroke(C3Border.Strong, BorderStrong),
                shadowElevation = C3Elevation.Card,
                modifier = Modifier.size(42.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Outlined.Person,
                        contentDescription = "Ir a mi perfil",
                        tint = TextPrimary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        // 2. Franja de Telemetría GPS
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Control,
            color = SurfaceCard,
            border = BorderStroke(C3Border.Subtle, BorderColor),
            shadowElevation = C3Elevation.Card
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(
                        imageVector = Icons.Outlined.LocationOn,
                        contentDescription = null,
                        tint = TextPrimary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(Modifier.width(7.dp))
                    Text(
                        text = if (hasPermission) "GPS activo · Chaclacayo" else "Habilitar GPS y micrófono",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(Modifier.width(8.dp))
                Surface(
                    shape = C3Shapes.Pill,
                    color = if (hasPermission) SuccessGreenSoft else WarningAmberSoft
                ) {
                    Text(
                        text = if (hasPermission) "LISTO" else "PENDIENTE",
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (hasPermission) SuccessGreen else WarningText,
                        style = C3TabularNumberStyle,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }
        }

        // 3. Banner de Emergencia Activa (si existe)
        activeEmergencia?.let { activa ->
            Surface(
                onClick = { navController.navigate("estado/${activa.id}") },
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(C3Border.Strong, SuccessGreen),
                shadowElevation = C3Elevation.Float,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .background(SuccessGreen, CircleShape)
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Alerta en curso · ${activa.tipo}",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = TextPrimary
                        )
                        Text(
                            text = "Estado: ${activa.estado.replace("_", " ")}",
                            fontSize = 11.5.sp,
                            color = TextSecondary
                        )
                    }
                    Surface(
                        shape = C3Shapes.Small,
                        color = SuccessGreen
                    ) {
                        Text(
                            text = "Ver mapa",
                            color = BrandInkOnPrimary,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp)
                        )
                    }
                }
            }
        }

        // 4. Módulo Protagónico de Despacho SOS (Policía y Serenazgo)
        HeroPoliceSosCard(
            config = POLICE_SERVICE,
            isSending = sendingTipo == TipoEmergencia.POLICIA,
            enabled = sendingTipo == null,
            onClick = { handleServiceClick(POLICE_SERVICE) },
            modifier = Modifier.fillMaxWidth()
        )

        // 5. Módulo Doble Secundario (SAMU + Bomberos)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Max),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            SECONDARY_SERVICES.forEach { service ->
                SecondarySosCard(
                    config = service,
                    isSending = sendingTipo == service.tipo,
                    enabled = sendingTipo == null,
                    onClick = { handleServiceClick(service) },
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                )
            }
        }

        // 6. Central telefónica directa segmentada (105 / 106 / 116)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = "CENTRAL TELEFÓNICA DIRECTA",
                style = MaterialTheme.typography.labelSmall,
                color = TextMuted
            )
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Control,
                color = SurfaceCard,
                border = BorderStroke(C3Border.Subtle, BorderColor),
                shadowElevation = C3Elevation.Card
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(IntrinsicSize.Min),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val dials = listOf("105" to "Policía", "106" to "SAMU", "116" to "Bomberos")
                    dials.forEachIndexed { idx, (number, title) ->
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clickable {
                                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$number")))
                                }
                                .padding(vertical = 10.dp, horizontal = 6.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = number,
                                fontSize = 14.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary,
                                style = C3TabularNumberStyle
                            )
                            Text(
                                text = title,
                                fontSize = 11.sp,
                                color = TextSecondary
                            )
                        }
                        if (idx < dials.lastIndex) {
                            VerticalDivider(color = BorderColor, modifier = Modifier.fillMaxHeight())
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = Icons.Outlined.Info,
                contentDescription = null,
                tint = TextMuted,
                modifier = Modifier.size(14.dp)
            )
            Spacer(Modifier.width(8.dp))
            Text(
                text = "Cada alerta remite DNI verificado, coordenadas GPS y respaldo ambiental a Central C3.",
                fontSize = 11.5.sp,
                lineHeight = 16.sp,
                color = TextMuted
            )
        }

        Spacer(
            modifier = Modifier
                .navigationBarsPadding()
                .height(92.dp)
        )
    }
}

@Composable
private fun HeroPoliceSosCard(
    config: ServicioConfig,
    isSending: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    C3HeroSosSurface(
        modifier = modifier,
        onClick = onClick,
        enabled = enabled
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = Color(0x1AFFFFFF),
                    border = BorderStroke(1.dp, Color(0x29FFFFFF)),
                    modifier = Modifier.size(48.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            painter = painterResource(id = config.iconResId),
                            contentDescription = null,
                            tint = BrandInkOnPrimary,
                            modifier = Modifier.size(26.dp)
                        )
                    }
                }

                Surface(
                    shape = C3Shapes.Pill,
                    color = Color(0x2EDC2626),
                    border = BorderStroke(1.dp, Color(0x59F87171))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .background(AlertRed, CircleShape)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = config.shortCode,
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFFFECACA),
                            fontSize = 10.5.sp
                        )
                    }
                }
            }

            Column {
                Text(
                    text = config.label,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = BrandInkOnPrimary
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = config.description,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = Color(0xB8FFFFFF)
                )
            }

            Surface(
                shape = C3Shapes.Control,
                color = AlertRed,
                shadowElevation = 4.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 15.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    if (isSending) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(
                                color = BrandInkOnPrimary,
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp
                            )
                            Spacer(Modifier.width(10.dp))
                            Text(
                                text = "Enviando alerta C3…",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandInkOnPrimary
                            )
                        }
                    } else {
                        Text(
                            text = "Activar alerta SOS",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandInkOnPrimary
                        )
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = null,
                            tint = BrandInkOnPrimary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SecondarySosCard(
    config: ServicioConfig,
    isSending: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    C3SosSurface(
        modifier = modifier,
        onClick = onClick,
        enabled = enabled
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = C3Shapes.Small,
                    color = BgApp,
                    border = BorderStroke(1.dp, BorderColor),
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        if (isSending) {
                            CircularProgressIndicator(
                                color = config.accentColor,
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp
                            )
                        } else {
                            Icon(
                                painter = painterResource(id = config.iconResId),
                                contentDescription = null,
                                tint = config.accentColor,
                                modifier = Modifier.size(21.dp)
                            )
                        }
                    }
                }
                Text(
                    text = config.shortCode,
                    style = MaterialTheme.typography.labelSmall,
                    color = TextMuted,
                    fontSize = 10.sp
                )
            }

            Spacer(Modifier.height(10.dp))

            Column {
                Text(
                    text = config.label,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary,
                    lineHeight = 18.sp
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    text = if (isSending) "Enviando alerta…" else config.description,
                    fontSize = 11.5.sp,
                    lineHeight = 15.5.sp,
                    color = TextSecondary
                )
            }
        }
    }
}
