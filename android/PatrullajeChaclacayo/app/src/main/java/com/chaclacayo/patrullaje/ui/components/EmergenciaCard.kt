package com.chaclacayo.patrullaje.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun EmergenciaCard(
    tipo: String,
    estado: String,
    distancia: String,
    isCoaccion: Boolean,
    onClick: () -> Unit
) {
    val bgColor = if (isCoaccion) Color(0xFF8B0000) else Color(0xFF1A1A2E)
    val borderColor = when (estado) {
        "PENDIENTE" -> Color(0xFFE02828)
        "DESPACHADA" -> Color(0xFFF6C23E)
        "EN_SITIO" -> Color(0xFF1E88E5)
        else -> Color.Gray
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(bgColor)
            .clickable { onClick() }
            .padding(16.dp)
    ) {
        Column {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = if (isCoaccion) "⚠ COACCIÓN" else tipo,
                    color = if (isCoaccion) Color.Red else Color.White,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = estado,
                    color = borderColor,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Distancia: $distancia",
                color = Color.Gray,
                fontSize = 14.sp
            )
        }
    }
}
