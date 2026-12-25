package com.chaclacayo.vecino.ui.historial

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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.HistoryToggleOff
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.ui.components.C3TopAppBar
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
import com.chaclacayo.vecino.ui.theme.CoactionBgSoft
import com.chaclacayo.vecino.ui.theme.CoactionViolet
import com.chaclacayo.vecino.ui.theme.StateCancelled
import com.chaclacayo.vecino.ui.theme.SuccessGreen
import com.chaclacayo.vecino.ui.theme.SuccessGreenSoft
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceSubtle
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary
import com.chaclacayo.vecino.ui.theme.WarningAmberSoft
import com.chaclacayo.vecino.ui.theme.WarningText
import com.chaclacayo.vecino.ui.theme.resolveVecinoServiceMeta
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val ACTIVE_STATES = setOf(
    "PENDIENTE",
    "PENDIENTE_SIN_UNIDAD",
    "SIN_UNIDAD",
    "DESPACHADA",
    "EN_LUGAR",
    "EN_SITIO",
    "ESCALADA",
    "COACCION"
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistorialScreen(
    viewModel: HistorialViewModel = hiltViewModel(),
    onOpenEstado: (String) -> Unit = {}
) {
    val emergencias by viewModel.emergencias.collectAsState()

    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf("ALL") }
    var selectedEmergencia by remember { mutableStateOf<Emergencia?>(null) }

    val sheetState = rememberModalBottomSheetState()
    var showBottomSheet by remember { mutableStateOf(false) }

    val filteredEmergencias = remember(searchQuery, selectedFilter, emergencias) {
        emergencias.filter { item ->
            val isActive = item.estado.uppercase() in ACTIVE_STATES
            val passesTab = when (selectedFilter) {
                "ACTIVE" -> isActive
                "DONE" -> !isActive
                else -> true
            }
            val passesQuery = searchQuery.isBlank() ||
                item.tipo.contains(searchQuery, ignoreCase = true) ||
                item.estado.contains(searchQuery, ignoreCase = true) ||
                item.id.contains(searchQuery, ignoreCase = true)
            passesTab && passesQuery
        }
    }

    if (showBottomSheet && selectedEmergencia != null) {
        ModalBottomSheet(
            onDismissRequest = {
                showBottomSheet = false
                selectedEmergencia = null
            },
            sheetState = sheetState,
            containerColor = SurfaceCard
        ) {
            BottomSheetContent(
                emergencia = selectedEmergencia!!,
                onClose = {
                    showBottomSheet = false
                    selectedEmergencia = null
                }
            )
        }
    }

    Scaffold(
        topBar = {
            C3TopAppBar(
                title = "Historial de alertas",
                subtitle = "${filteredEmergencias.size} reportes vinculados a tu cuenta"
            )
        },
        containerColor = BgApp
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Buscar por código, servicio o estado…", color = TextMuted) },
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Outlined.Search,
                            contentDescription = "Buscar",
                            tint = TextMuted
                        )
                    },
                    singleLine = true,
                    shape = C3Shapes.Small,
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedContainerColor = SurfaceCard,
                        focusedContainerColor = SurfaceCard,
                        unfocusedBorderColor = BorderStrong,
                        focusedBorderColor = BrandPrimary,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("ALL" to "Todas", "ACTIVE" to "Activas", "DONE" to "Finalizadas").forEach { (key, label) ->
                        val active = selectedFilter == key
                        Surface(
                            onClick = { selectedFilter = key },
                            shape = C3Shapes.Small,
                            color = if (active) BrandPrimary else SurfaceCard,
                            border = BorderStroke(1.dp, if (active) BrandPrimary else BorderColor)
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (active) BrandInkOnPrimary else TextSecondary,
                                modifier = Modifier.padding(horizontal = 13.dp, vertical = 8.dp)
                            )
                        }
                    }
                }
            }

            if (filteredEmergencias.isEmpty()) {
                EmptyStateView(isSearch = searchQuery.isNotBlank() || selectedFilter != "ALL")
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 2.dp, bottom = 108.dp),
                    verticalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    items(filteredEmergencias, key = { it.id }) { emergencia ->
                        val activa = emergencia.estado.uppercase() in ACTIVE_STATES
                        EmergenciaCard(
                            emergencia = emergencia,
                            onClick = {
                                if (activa) {
                                    onOpenEstado(emergencia.id)
                                } else {
                                    selectedEmergencia = emergencia
                                    showBottomSheet = true
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun EmptyStateView(isSearch: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(
            imageVector = if (isSearch) Icons.Filled.SearchOff else Icons.Filled.HistoryToggleOff,
            contentDescription = null,
            tint = BorderStrong,
            modifier = Modifier.size(56.dp)
        )
        Spacer(modifier = Modifier.height(14.dp))
        Text(
            text = if (isSearch) "Sin coincidencias" else "Aún no tienes reportes",
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = if (isSearch) "Intenta cambiar el filtro o los términos de búsqueda." else "Aquí aparecerá el historial de todas tus alertas enviadas.",
            color = TextSecondary,
            fontSize = 13.sp,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
fun EmergenciaCard(emergencia: Emergencia, onClick: () -> Unit) {
    val serviceMeta = resolveVecinoServiceMeta(emergencia.tipo)
    val statusTheme = getStatusTheme(emergencia.estado)
    val peLocale = remember { Locale("es", "PE") }
    val sdf = remember(peLocale) { SimpleDateFormat("dd MMM yyyy · HH:mm", peLocale) }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        color = SurfaceCard,
        shape = C3Shapes.Card,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Float
    ) {
        Row(
            modifier = Modifier.padding(13.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                modifier = Modifier.size(42.dp),
                shape = RoundedCornerShape(11.dp),
                color = BgApp,
                border = BorderStroke(1.dp, BorderColor)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        painter = painterResource(id = serviceMeta.iconRes),
                        contentDescription = serviceMeta.label,
                        tint = serviceMeta.color,
                        modifier = Modifier.size(21.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = serviceMeta.label,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(Modifier.width(8.dp))
                    Surface(
                        color = statusTheme.bgColor,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .background(statusTheme.textColor, CircleShape)
                            )
                            Spacer(Modifier.width(5.dp))
                            Text(
                                text = emergencia.estado.replace("_", " "),
                                color = statusTheme.textColor,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                Spacer(Modifier.height(4.dp))

                Text(
                    text = "#${emergencia.id.take(8).uppercase()} · ${sdf.format(Date(emergencia.timestampMs))}",
                    color = TextMuted,
                    fontSize = 11.sp,
                    style = C3TabularNumberStyle
                )
            }
        }
    }
}

@Composable
fun BottomSheetContent(
    emergencia: Emergencia,
    onClose: () -> Unit = {}
) {
    val serviceMeta = resolveVecinoServiceMeta(emergencia.tipo)
    val peLocale = remember { Locale("es", "PE") }
    val sdf = remember(peLocale) { SimpleDateFormat("dd MMM yyyy · HH:mm", peLocale) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(start = 20.dp, end = 20.dp, bottom = 26.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "${serviceMeta.label} · ${emergencia.estado.replace("_", " ")}",
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp,
            color = TextPrimary
        )
        Text(
            text = "Folio #${emergencia.id.take(8).uppercase()} · Central C3 Chaclacayo",
            fontSize = 12.5.sp,
            color = TextSecondary,
            style = C3TabularNumberStyle
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            SheetKvCell(
                label = "Fecha y hora",
                value = sdf.format(Date(emergencia.timestampMs)),
                modifier = Modifier.weight(1f)
            )
            SheetKvCell(
                label = "Unidad",
                value = emergencia.patrullaAsignadaId ?: "Sin unidad",
                modifier = Modifier.weight(1f)
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            SheetKvCell(
                label = "Estado",
                value = emergencia.estado.replace("_", " "),
                modifier = Modifier.weight(1f)
            )
            SheetKvCell(
                label = "Ubicación GPS",
                value = "Enviada a C3",
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(Modifier.height(4.dp))

        Button(
            onClick = onClose,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = C3Shapes.Control,
            colors = ButtonDefaults.buttonColors(
                containerColor = SurfaceSubtle,
                contentColor = TextPrimary
            )
        ) {
            Text("Cerrar", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        }
    }
}

@Composable
private fun SheetKvCell(
    label: String,
    value: String,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = C3Shapes.Small,
        color = BgApp,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Card
    ) {
        Column(modifier = Modifier.padding(11.dp)) {
            Text(text = label, fontSize = 11.sp, color = TextMuted)
            Spacer(Modifier.height(2.dp))
            Text(
                text = value,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

data class StatusTheme(val bgColor: Color, val textColor: Color)

fun getStatusTheme(estado: String): StatusTheme {
    return when (estado.uppercase()) {
        "PENDIENTE" -> StatusTheme(AlertRedSoft, AlertRedText)
        "PENDIENTE_SIN_UNIDAD", "ESCALADA" -> StatusTheme(WarningAmberSoft, WarningText)
        "COACCION" -> StatusTheme(CoactionBgSoft, CoactionViolet)
        "DESPACHADA" -> StatusTheme(WarningAmberSoft, WarningText)
        "EN_LUGAR", "EN_SITIO" -> StatusTheme(SuccessGreenSoft, SuccessGreen)
        "RESUELTA" -> StatusTheme(SuccessGreenSoft, SuccessGreen)
        "CANCELADA" -> StatusTheme(SurfaceSubtle, StateCancelled)
        else -> StatusTheme(SurfaceSubtle, TextSecondary)
    }
}
