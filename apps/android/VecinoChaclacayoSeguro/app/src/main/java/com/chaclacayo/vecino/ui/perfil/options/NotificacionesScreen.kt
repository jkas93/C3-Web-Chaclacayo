package com.chaclacayo.vecino.ui.perfil.options

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.LocalHospital
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.ui.components.C3TopAppBar
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceSubtle
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary

@Composable
fun NotificacionesScreen(
    onBack: () -> Unit,
    viewModel: NotificacionesViewModel = hiltViewModel()
) {
    val boletines by viewModel.boletines.collectAsState()
    val reportes by viewModel.reportes.collectAsState()

    Scaffold(
        topBar = {
            C3TopAppBar(
                title = "Notificaciones",
                subtitle = "Alertas y avisos vecinales",
                onBack = onBack
            )
        },
        containerColor = BgApp
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp)
        ) {
            Surface(
                color = SurfaceCard,
                shape = C3Shapes.Card,
                border = BorderStroke(C3Border.Subtle, BorderColor),
                shadowElevation = C3Elevation.Float,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    NotificationToggleRow(
                        icon = Icons.Outlined.NotificationsActive,
                        title = "Alertas de emergencia C3",
                        description = "Confirmaciones de despacho, arribo de patrulla y avisos críticos del distrito.",
                        badgeText = "Obligatorio por seguridad",
                        isChecked = true,
                        onCheckedChange = null
                    )

                    HorizontalDivider(color = BorderColor)

                    NotificationToggleRow(
                        icon = Icons.Outlined.Campaign,
                        title = "Boletines de seguridad",
                        description = "Recomendaciones preventivas, cortes viales y campañas de Serenazgo.",
                        isChecked = boletines,
                        onCheckedChange = { viewModel.toggleBoletines(it) }
                    )

                    HorizontalDivider(color = BorderColor)

                    NotificationToggleRow(
                        icon = Icons.Outlined.LocalHospital,
                        title = "Estado de mis reportes",
                        description = "Actualizaciones cuando un operador valida o cierra tu incidente.",
                        isChecked = reportes,
                        onCheckedChange = { viewModel.toggleReportes(it) }
                    )
                }
            }
        }
    }
}

@Composable
private fun NotificationToggleRow(
    icon: ImageVector,
    title: String,
    description: String,
    badgeText: String? = null,
    isChecked: Boolean,
    onCheckedChange: ((Boolean) -> Unit)?
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(15.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Surface(
            modifier = Modifier.size(38.dp),
            shape = RoundedCornerShape(10.dp),
            color = BgApp,
            border = BorderStroke(C3Border.Subtle, BorderColor),
            shadowElevation = C3Elevation.Card
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(imageVector = icon, contentDescription = null, tint = TextPrimary, modifier = Modifier.size(19.dp))
            }
        }

        Spacer(modifier = Modifier.width(12.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(text = title, fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            Text(text = description, fontSize = 12.sp, color = TextSecondary, lineHeight = 17.sp)
            if (badgeText != null) {
                Surface(
                    shape = C3Shapes.Pill,
                    color = SurfaceSubtle,
                    modifier = Modifier.padding(top = 6.dp)
                ) {
                    Text(
                        text = badgeText,
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextSecondary,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
        }

        Spacer(modifier = Modifier.width(10.dp))

        Switch(
            checked = isChecked,
            onCheckedChange = onCheckedChange,
            enabled = onCheckedChange != null,
            colors = SwitchDefaults.colors(
                checkedThumbColor = BrandInkOnPrimary,
                checkedTrackColor = BrandPrimary,
                uncheckedThumbColor = BrandInkOnPrimary,
                uncheckedTrackColor = SurfaceSubtle,
                uncheckedBorderColor = BorderColor
            )
        )
    }
}
