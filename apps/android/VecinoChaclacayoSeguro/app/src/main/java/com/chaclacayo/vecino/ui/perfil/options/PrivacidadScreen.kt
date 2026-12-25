package com.chaclacayo.vecino.ui.perfil.options

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.chaclacayo.vecino.ui.components.C3SurfaceCard
import com.chaclacayo.vecino.ui.components.C3TopAppBar
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary

@Composable
fun PrivacidadScreen(
    onBack: () -> Unit
) {
    Scaffold(
        topBar = {
            C3TopAppBar(
                title = "Privacidad y datos",
                subtitle = "Tratamiento transparente C3",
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
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            PrivacySection(
                icon = Icons.Outlined.Person,
                title = "Uso de datos personales",
                content = "Tu DNI, nombre y domicilio se usan exclusivamente para validar tu identidad ciudadana ante Serenazgo y despachar ayuda sin demoras."
            )

            PrivacySection(
                icon = Icons.Outlined.LocationOn,
                title = "Ubicación y telemetría GPS",
                content = "La ubicación se transmite únicamente mientras envías una alerta SOS o mantienes activo el seguimiento de una unidad asignada."
            )

            PrivacySection(
                icon = Icons.Outlined.Mic,
                title = "Respaldo de audio en emergencias",
                content = "El clip ambiental se cifra de extremo a extremo al activarse un SOS o el modo coacción para ayudar al operador a evaluar el riesgo real."
            )

            PrivacySection(
                icon = Icons.Outlined.Shield,
                title = "Retención y consentimiento",
                content = "Las grabaciones y trazas se custodian conforme a la Ley N.° 29733 de Protección de Datos Personales del Perú."
            )
        }
    }
}

@Composable
fun PrivacySection(icon: ImageVector, title: String, content: String) {
    C3SurfaceCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.Top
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
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary,
                    modifier = Modifier.padding(bottom = 4.dp)
                )
                Text(
                    text = content,
                    fontSize = 13.sp,
                    color = TextSecondary,
                    lineHeight = 19.sp
                )
            }
        }
    }
}
