package com.chaclacayo.vecino.ui.home

import android.Manifest
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.core.content.ContextCompat
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.navigation.NavController
import com.chaclacayo.vecino.data.model.TipoEmergencia
import com.chaclacayo.vecino.ui.components.OfflineBanner
import com.chaclacayo.vecino.ui.theme.*

data class ServicioConfig(
    val tipo: TipoEmergencia,
    val label: String,
    val iconResId: Int,
    val gradientStart: Color,
    val gradientEnd: Color,
    val description: String
)

private val SERVICIOS = listOf(
    ServicioConfig(
        tipo = TipoEmergencia.POLICIA,
        label = "POLICÍA",
        iconResId = com.chaclacayo.vecino.R.drawable.ic_custom_police,
        gradientStart = PoliceGradientStart,
        gradientEnd = PoliceGradientEnd,
        description = "Seguridad ciudadana y reporte de incidentes"
    ),
    ServicioConfig(
        tipo = TipoEmergencia.SALUD,
        label = "SALUD",
        iconResId = com.chaclacayo.vecino.R.drawable.ic_custom_health,
        gradientStart = HealthGradientStart,
        gradientEnd = HealthGradientEnd,
        description = "Urgencia médica, ambulancia y primeros auxilios"
    ),
    ServicioConfig(
        tipo = TipoEmergencia.BOMBEROS,
        label = "BOMBEROS",
        iconResId = com.chaclacayo.vecino.R.drawable.ic_custom_fire,
        gradientStart = FireGradientStart,
        gradientEnd = FireGradientEnd,
        description = "Incendios, rescate y emergencias con fuego"
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    navController: NavController,
    viewModel: HomeViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    var hasPermission by remember { mutableStateOf(false) }
    var selectedServicio by remember { mutableStateOf<ServicioConfig?>(null) }
    var showConfirmDialog by remember { mutableStateOf(false) }
    var showBackgroundPermissionDialog by remember { mutableStateOf(false) }

    val navegarId by viewModel.navegarEmergenciaId.collectAsState()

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
            if (bgPermission != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                showBackgroundPermissionDialog = true
            }
        }
    }

    if (showBackgroundPermissionDialog) {
        AlertDialog(
            onDismissRequest = { showBackgroundPermissionDialog = false },
            title = { Text("Ubicación en segundo plano", fontWeight = FontWeight.Bold) },
            text = { Text("Para mantener el seguimiento durante una emergencia o en Modo Sigilo, selecciona “Permitir todo el tiempo” en la siguiente pantalla.") },
            confirmButton = {
                Button(onClick = {
                    showBackgroundPermissionDialog = false
                    backgroundLocationLauncher.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
                }) {
                    Text("Continuar")
                }
            }
        )
    }

    val hapticConfirm = androidx.compose.ui.platform.LocalHapticFeedback.current
    if (showConfirmDialog && selectedServicio != null) {
        val servicio = selectedServicio!!
        AlertDialog(
            onDismissRequest = {
                showConfirmDialog = false
                selectedServicio = null
            },
            icon = {
                androidx.compose.material3.Icon(
                    painter = androidx.compose.ui.res.painterResource(id = servicio.iconResId),
                    contentDescription = null,
                    modifier = Modifier.size(40.dp),
                    tint = servicio.gradientStart
                )
            },
            title = {
                Text("Confirmar alerta de ${servicio.label.lowercase()}", textAlign = TextAlign.Center, fontWeight = FontWeight.Bold)
            },
            text = {
                Text("La central recibirá tu ubicación y los datos necesarios para atenderte. Úsalo solo ante una emergencia real.", textAlign = TextAlign.Center, color = TextSecondary)
            },
            confirmButton = {
                Button(
                    onClick = {
                        hapticConfirm.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.TextHandleMove)
                        showConfirmDialog = false
                        viewModel.sendSos(context, servicio.tipo)
                    },
                    modifier = Modifier.height(52.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = AlertRed)
                ) {
                    Text("Enviar alerta", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    showConfirmDialog = false
                    selectedServicio = null
                }) {
                    Text("Cancelar")
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        OfflineBanner()

        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .height(88.dp),
            color = Navy900
        ) {
            Row(
                modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(shape = RoundedCornerShape(12.dp), color = C3CyanSoft.copy(alpha = 0.12f)) {
                    Icon(
                        imageVector = Icons.Filled.Security,
                        contentDescription = null,
                        tint = C3Cyan,
                        modifier = Modifier.padding(10.dp).size(26.dp)
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text("C3 CHACLACAYO", color = White, fontSize = 17.sp, fontWeight = FontWeight.ExtraBold)
                    Text("Vecino seguro", color = White.copy(alpha = 0.72f), fontSize = 13.sp)
                }
                Spacer(modifier = Modifier.weight(1f))
                IconButton(onClick = { navController.navigate("perfil") }) {
                    Icon(Icons.Filled.Person, contentDescription = "Abrir perfil", tint = White)
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text("¿Qué ayuda necesitas?", color = TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
                Spacer(Modifier.height(4.dp))
                Text("Selecciona el servicio. Confirmaremos antes de enviar la alerta.", color = TextSecondary, fontSize = 14.sp)
            }

            Spacer(Modifier.height(2.dp))
            val haptic = androidx.compose.ui.platform.LocalHapticFeedback.current
            
            SERVICIOS.forEach { servicio ->
                ServicioButton(
                    config = servicio,
                    isSending = viewModel.isSending.value,
                    onClick = {
                        haptic.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
                        if (!hasPermission) {
                            Toast.makeText(context, "Se requieren permisos de GPS y Audio", Toast.LENGTH_LONG).show()
                            return@ServicioButton
                        }
                        selectedServicio = servicio
                        showConfirmDialog = true
                    }
                )
            }

            Spacer(modifier = Modifier.height(8.dp))
            Surface(
                shape = C3Shapes.Control,
                color = WarningOrange.copy(alpha = 0.10f),
                border = BorderStroke(1.dp, WarningOrange.copy(alpha = 0.28f)),
                modifier = Modifier.fillMaxWidth().padding(bottom = 20.dp)
            ) {
                Row(Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
                    Icon(Icons.Filled.Info, contentDescription = null, tint = WarningOrange, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Solo para emergencias reales. El uso indebido es responsabilidad del usuario.", style = MaterialTheme.typography.bodySmall, color = TextPrimary)
                }
            }
        }
    }
}

@Composable
private fun ServicioButton(
    config: ServicioConfig,
    isSending: Boolean,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        enabled = !isSending,
        shape = C3Shapes.Card,
        color = White,
        border = BorderStroke(1.dp, BorderColor),
        shadowElevation = 2.dp,
        modifier = Modifier
            .fillMaxWidth()
            .height(108.dp)
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            if (isSending) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(
                        color = config.gradientStart,
                        modifier = Modifier.size(32.dp),
                        strokeWidth = 3.dp
                    )
                }
            } else {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 16.dp, vertical = 14.dp)
                ) {
                    Surface(shape = RoundedCornerShape(14.dp), color = config.gradientStart.copy(alpha = 0.10f)) {
                        androidx.compose.material3.Icon(
                            painter = androidx.compose.ui.res.painterResource(id = config.iconResId),
                            contentDescription = null,
                            tint = config.gradientStart,
                            modifier = Modifier.padding(13.dp).size(34.dp)
                        )
                    }

                    Spacer(modifier = Modifier.width(14.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = config.label,
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 19.sp,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = config.description,
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextSecondary,
                            lineHeight = 18.sp,
                            fontSize = 13.sp
                        )
                    }
                    Icon(Icons.Filled.ChevronRight, contentDescription = "Seleccionar ${config.label}", tint = config.gradientStart)
                }
            }
        }
    }
}
