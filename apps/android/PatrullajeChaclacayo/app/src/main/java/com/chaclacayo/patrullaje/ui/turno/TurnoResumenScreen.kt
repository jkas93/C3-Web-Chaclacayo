package com.chaclacayo.patrullaje.ui.turno

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Navigation
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.patrullaje.ui.home.HomeViewModel
import com.chaclacayo.patrullaje.ui.perfil.PerfilViewModel
import com.chaclacayo.patrullaje.ui.theme.AlertRed
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.C3DisplayNumberStyle
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.C3TabularNumberStyle
import com.chaclacayo.patrullaje.ui.theme.StateCancelled
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SuccessGreenSoft
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.SurfaceSubtle
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.theme.WarningAmberSoft
import com.chaclacayo.patrullaje.ui.theme.WarningText
import com.chaclacayo.patrullaje.ui.theme.resolvePatrolServiceMeta

@Composable
fun TurnoResumenScreen(
    onNavigateToDetalle: (String) -> Unit,
    onNavigateToHome: () -> Unit,
    homeViewModel: HomeViewModel = hiltViewModel(),
    perfilViewModel: PerfilViewModel = hiltViewModel()
) {
    val estado by homeViewModel.estado.collectAsState()
    val emergenciaActiva by homeViewModel.emergenciaActivaId.collectAsState()
    val perfil by perfilViewModel.uiState.collectAsState()
    val serviceMeta = resolvePatrolServiceMeta(perfil.tipoServicio.ifBlank { "POLICIA" })

    val isEnServicio = estado == "EN_SERVICIO" || emergenciaActiva != null
    val (dotColor, chipBg, chipFg, statusLabel) = when {
        isEnServicio -> Quadruple(Color(0xFFB45309), WarningAmberSoft, WarningText, "En servicio")
        estado == "DISPONIBLE" -> Quadruple(SuccessGreen, SuccessGreenSoft, SuccessGreen, "Disponible")
        else -> Quadruple(StateCancelled, SurfaceSubtle, StateCancelled, "Fuera de servicio")
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
            .statusBarsPadding()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Cabecera limpia
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 2.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Mi turno",
                    style = MaterialTheme.typography.headlineMedium,
                    color = TextPrimary
                )
                Spacer(Modifier.height(2.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = perfil.unidad.ifBlank { "Unidad C3" },
                        style = C3TabularNumberStyle,
                        fontSize = 13.5.sp,
                        color = TextSecondary
                    )
                    Text(
                        text = " · Placa ${perfil.placa}",
                        style = C3TabularNumberStyle,
                        fontSize = 13.5.sp,
                        color = TextSecondary
                    )
                }
            }

            Surface(
                shape = RoundedCornerShape(14.dp),
                color = serviceMeta.bgColor
            ) {
                Box(modifier = Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                    Icon(
                        painter = painterResource(id = serviceMeta.iconRes),
                        contentDescription = serviceMeta.label,
                        tint = serviceMeta.color,
                        modifier = Modifier.size(24.dp)
                    )
                }
            }
        }

        // Tarjeta de estado + métricas concéntricas (Card 24dp, padding 14dp -> Tile 10dp)
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Card,
            color = SurfaceCard,
            border = BorderStroke(1.dp, BorderSubtle),
            shadowElevation = 3.dp
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(Modifier.size(8.dp).background(dotColor, CircleShape))
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = "Estado operativo",
                        color = TextSecondary,
                        fontSize = 13.5.sp,
                        modifier = Modifier.weight(1f)
                    )
                    Surface(shape = C3Shapes.Pill, color = chipBg) {
                        Text(
                            text = statusLabel,
                            color = chipFg,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    MetricBox(
                        title = "Atendidas hoy",
                        value = "${perfil.emergenciasAtendidasHoy}",
                        accent = BrandPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    MetricBox(
                        title = "Frenadas bruscas",
                        value = "${perfil.frenadasBruscasTotales}",
                        accent = if (perfil.frenadasBruscasTotales > 0) WarningText else SuccessGreen,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Misión activa o estado en espera
        val activeId = emergenciaActiva
        if (activeId != null) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Card,
                color = Color(0xFFFFF9F9),
                border = BorderStroke(1.dp, AlertRed.copy(alpha = 0.35f)),
                shadowElevation = 3.dp
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Misión activa asignada",
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Surface(shape = C3Shapes.Pill, color = AlertRed) {
                            Text(
                                text = "P1",
                                color = Color.White,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                            )
                        }
                    }

                    Text(
                        text = "Despacho ${activeId.take(10)}",
                        style = C3TabularNumberStyle,
                        fontSize = 13.sp,
                        color = TextSecondary
                    )

                    Button(
                        onClick = { onNavigateToDetalle(activeId) },
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        shape = C3Shapes.Pill,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = BrandPrimary,
                            contentColor = Color.White
                        )
                    ) {
                        Icon(Icons.Default.Navigation, contentDescription = null, modifier = Modifier.size(17.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Abrir ruta y detalles", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                }
            }
        } else {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(1.dp, BorderSubtle),
                shadowElevation = 3.dp
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "Sin incidentes activos",
                        style = MaterialTheme.typography.titleMedium,
                        color = TextPrimary
                    )
                    Text(
                        text = "Al recibir un despacho de Central C3 la alerta táctica se abrirá automáticamente en pantalla.",
                        style = MaterialTheme.typography.bodyMedium,
                        fontSize = 13.5.sp,
                        color = TextSecondary
                    )
                    Button(
                        onClick = onNavigateToHome,
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        shape = C3Shapes.Pill,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = SurfaceSubtle,
                            contentColor = BrandPrimary
                        ),
                        elevation = null
                    ) {
                        Text("Volver al mapa", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                }
            }
        }
    }
}

private data class Quadruple<A, B, C, D>(val a: A, val b: B, val c: C, val d: D)

@Composable
private fun MetricBox(
    title: String,
    value: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = C3Shapes.Tile,
        color = SurfaceSubtle
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(
                text = title,
                color = TextSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = value,
                style = C3DisplayNumberStyle,
                color = accent,
                fontSize = 32.sp
            )
        }
    }
}
