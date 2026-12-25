package com.chaclacayo.patrullaje.ui.alerta

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Navigation
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.patrullaje.service.AlarmService
import com.chaclacayo.patrullaje.ui.detalle.DetalleEmergenciaViewModel
import com.chaclacayo.patrullaje.ui.theme.AlertRed
import com.chaclacayo.patrullaje.ui.theme.AlertRedSoft
import com.chaclacayo.patrullaje.ui.theme.AlertRedText
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.C3DisplayNumberStyle
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.CoactionBgDark
import com.chaclacayo.patrullaje.ui.theme.CoactionSurfaceDark
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.SurfaceSubtle
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.theme.WarningAmberSoft
import com.chaclacayo.patrullaje.ui.theme.WarningText
import com.chaclacayo.patrullaje.ui.theme.resolvePatrolServiceMeta

/**
 * Pantalla táctica dedicada al despacho entrante.
 * - Emergencia estándar: tema normal claro Grafito & Piedra con KPI de alto contraste.
 * - Alerta COACCIÓN: silencia sirena física y activa modo sigilo violeta.
 */
@Composable
fun AlertaEntranteScreen(
    emergenciaId: String,
    initialCoaccion: Boolean = false,
    onAceptar: () -> Unit,
    onDescartar: () -> Unit,
    viewModel: DetalleEmergenciaViewModel = hiltViewModel()
) {
    LaunchedEffect(emergenciaId) {
        viewModel.bind(emergenciaId)
    }

    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()
    val e = uiState.emergencia
    val isCoaccion = initialCoaccion || e?.esCoaccion == true || e?.estado == "COACCION"
    var alarmActive by remember { mutableStateOf(AlarmService.isActive()) }

    LaunchedEffect(isCoaccion) {
        if (isCoaccion) {
            AlarmService.stopAlarm(context)
            alarmActive = false
        }
    }

    val serviceMeta = resolvePatrolServiceMeta(e?.tipo ?: "POLICIA")
    val bgColor = if (isCoaccion) CoactionBgDark else BgApp
    val cardColor = if (isCoaccion) CoactionSurfaceDark else SurfaceCard
    val cardBorder = if (isCoaccion) Color(0x59A78BFA) else BorderSubtle
    val primaryTextColor = if (isCoaccion) Color.White else TextPrimary
    val secondaryTextColor = if (isCoaccion) Color(0xFFDDD6FE) else TextSecondary

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = bgColor
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Cabecera superior + contexto del despacho
            Column {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = C3Shapes.Pill,
                        color = if (isCoaccion) Color(0x478B5CF6) else AlertRedSoft
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .background(if (isCoaccion) Color.White else AlertRedText, CircleShape)
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = if (isCoaccion) "ALERTA SILENCIOSA · COACCIÓN" else "DESPACHO TÁCTICO",
                                color = if (isCoaccion) Color.White else AlertRedText,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.ExtraBold
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = when {
                                isCoaccion -> "Sin sirena"
                                alarmActive -> "Sirena activa"
                                else -> "Silenciada"
                            },
                            color = when {
                                isCoaccion -> Color(0xFFDDD6FE)
                                alarmActive -> AlertRedText
                                else -> TextSecondary
                            },
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        e?.prioridad?.let { prio ->
                            Surface(
                                shape = C3Shapes.Pill,
                                color = if (prio == "P1") AlertRed else WarningAmberSoft
                            ) {
                                Text(
                                    text = prio,
                                    color = if (prio == "P1") Color.White else WarningText,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }

                Spacer(Modifier.height(22.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = if (isCoaccion) Color(0x428B5CF6) else serviceMeta.bgColor
                    ) {
                        Box(
                            modifier = Modifier.size(54.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                painter = painterResource(id = serviceMeta.iconRes),
                                contentDescription = serviceMeta.label,
                                tint = if (isCoaccion) Color.White else serviceMeta.color,
                                modifier = Modifier.size(28.dp)
                            )
                        }
                    }

                    Column {
                        Text(
                            text = "${serviceMeta.label.uppercase()} · CENTRAL C3",
                            style = MaterialTheme.typography.labelMedium,
                            color = secondaryTextColor
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = if (isCoaccion) "Proceder con sigilo" else "Nueva emergencia",
                            style = MaterialTheme.typography.headlineMedium,
                            color = primaryTextColor
                        )
                    }
                }

                Spacer(Modifier.height(12.dp))

                Text(
                    text = if (isCoaccion)
                        "Código de amenaza activado. No use sirena ni llame por teléfono al aproximarse."
                    else
                        "Diríjase de inmediato al punto marcado. El vecino espera asistencia.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (isCoaccion) Color(0xFFEDE9FE) else TextSecondary
                )
            }

            // Bloque central de lectura instantánea (ETA + Distancia + Ciudadano)
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = C3Shapes.Card,
                    color = cardColor,
                    border = BorderStroke(1.dp, cardBorder),
                    shadowElevation = if (isCoaccion) 0.dp else 4.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(IntrinsicSize.Min)
                            .padding(vertical = 22.dp, horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = "ETA",
                                style = MaterialTheme.typography.labelMedium,
                                color = secondaryTextColor
                            )
                            Spacer(Modifier.height(4.dp))
                            Row(verticalAlignment = Alignment.Bottom) {
                                Text(
                                    text = "${uiState.etaMinutos ?: "--"}",
                                    style = C3DisplayNumberStyle,
                                    fontSize = 36.sp,
                                    color = primaryTextColor
                                )
                                if (uiState.etaMinutos != null) {
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = "min",
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = secondaryTextColor,
                                        modifier = Modifier.padding(bottom = 5.dp)
                                    )
                                }
                            }
                        }

                        Box(
                            modifier = Modifier
                                .width(1.dp)
                                .fillMaxHeight()
                                .background(if (isCoaccion) Color(0xFF5B21B6) else BorderSubtle)
                        )

                        Column(
                            modifier = Modifier.weight(1f),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = "DISTANCIA",
                                style = MaterialTheme.typography.labelMedium,
                                color = secondaryTextColor
                            )
                            Spacer(Modifier.height(4.dp))
                            val meters = e?.distanciaMetros
                            val (distVal, distUnit) = when {
                                meters == null -> "--" to ""
                                meters >= 1000 -> String.format(java.util.Locale.US, "%.1f", meters / 1000f) to "km"
                                else -> "$meters" to "m"
                            }
                            Row(verticalAlignment = Alignment.Bottom) {
                                Text(
                                    text = distVal,
                                    style = C3DisplayNumberStyle,
                                    fontSize = 36.sp,
                                    color = if (isCoaccion) Color(0xFFC4B5FD) else BrandPrimary
                                )
                                if (distUnit.isNotEmpty()) {
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = distUnit,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = secondaryTextColor,
                                        modifier = Modifier.padding(bottom = 5.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                val nombreVecino = e?.vecinoNombre?.ifBlank { "Vecino verificado" } ?: "Cargando ciudadano…"
                val iniciales = nombreVecino
                    .split(" ")
                    .filter { it.isNotBlank() }
                    .take(2)
                    .joinToString("") { it.first().uppercase() }
                    .ifBlank { "C3" }

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = C3Shapes.Card,
                    color = cardColor,
                    border = BorderStroke(1.dp, cardBorder),
                    shadowElevation = if (isCoaccion) 0.dp else 3.dp
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .background(
                                    if (isCoaccion) Color(0x3DA78BFA) else SurfaceSubtle,
                                    CircleShape
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = iniciales,
                                style = MaterialTheme.typography.labelMedium,
                                color = primaryTextColor,
                                fontWeight = FontWeight.ExtraBold
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = nombreVecino,
                                style = MaterialTheme.typography.titleMedium,
                                fontSize = 15.sp,
                                color = primaryTextColor
                            )
                            Text(
                                text = if (e?.vecinoDni?.isNotBlank() == true) "DNI ${e.vecinoDni} · Central C3" else "Emergencia activa · Chaclacayo",
                                fontSize = 12.5.sp,
                                color = secondaryTextColor
                            )
                        }
                    }
                }
            }

            // Zona inferior ergonómica (CTAs píldora)
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = {
                        AlarmService.stopAlarm(context)
                        alarmActive = false
                        onAceptar()
                    },
                    modifier = Modifier.fillMaxWidth().height(58.dp),
                    shape = C3Shapes.Pill,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isCoaccion) Color.White else BrandPrimary,
                        contentColor = if (isCoaccion) Color(0xFF1E0942) else Color.White
                    )
                ) {
                    Icon(
                        if (isCoaccion) Icons.Default.Shield else Icons.Default.Navigation,
                        contentDescription = null,
                        modifier = Modifier.size(19.dp)
                    )
                    Spacer(Modifier.width(9.dp))
                    Text(
                        text = if (isCoaccion) "Atender con sigilo" else "Aceptar y ver ruta",
                        style = MaterialTheme.typography.labelLarge,
                        fontSize = 16.sp
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (!isCoaccion) {
                        Button(
                            onClick = {
                                AlarmService.stopAlarm(context)
                                alarmActive = false
                            },
                            enabled = alarmActive,
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = C3Shapes.Pill,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (alarmActive) WarningAmberSoft else SurfaceSubtle,
                                contentColor = if (alarmActive) WarningText else TextSecondary,
                                disabledContainerColor = SurfaceSubtle,
                                disabledContentColor = TextSecondary
                            ),
                            elevation = null
                        ) {
                            Text(
                                text = if (alarmActive) "Silenciar" else "Silenciada",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }
                    }

                    Button(
                        onClick = {
                            AlarmService.stopAlarm(context)
                            onDescartar()
                        },
                        modifier = Modifier.weight(1f).height(48.dp),
                        shape = C3Shapes.Pill,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isCoaccion) Color(0x24FFFFFF) else SurfaceSubtle,
                            contentColor = if (isCoaccion) Color.White else TextPrimary
                        ),
                        elevation = null
                    ) {
                        Text("Ir al mapa", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                }
            }
        }
    }
}
