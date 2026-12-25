package com.chaclacayo.vecino.ui.perfil.options

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.chaclacayo.vecino.ui.components.C3SurfaceCard
import com.chaclacayo.vecino.ui.components.C3TopAppBar
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.C3TabularNumberStyle
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceSubtle
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary

@Composable
fun SoporteScreen(
    onBack: () -> Unit
) {
    val context = LocalContext.current

    Scaffold(
        topBar = {
            C3TopAppBar(
                title = "Soporte municipal C3",
                subtitle = "Canales de ayuda y preguntas",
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
            C3SurfaceCard {
                Text(
                    text = "Mesa de ayuda ciudadana",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Atención administrativa y soporte técnico de Vecino Seguro Chaclacayo.",
                    fontSize = 13.sp,
                    color = TextSecondary
                )
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = { sendEmail(context, "seguridad@munichaclacayo.gob.pe") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp),
                    shape = C3Shapes.Control,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = SurfaceSubtle,
                        contentColor = TextPrimary
                    )
                ) {
                    Text("seguridad@munichaclacayo.gob.pe", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                }
                Spacer(Modifier.height(8.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("105" to "PNP", "106" to "SAMU", "116" to "Bomb.").forEach { (num, lbl) ->
                        OutlinedButton(
                            onClick = { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$num"))) },
                            modifier = Modifier
                                .weight(1f)
                                .height(44.dp),
                            shape = C3Shapes.Control,
                            border = BorderStroke(1.dp, BorderStrong),
                            colors = ButtonDefaults.outlinedButtonColors(
                                containerColor = SurfaceCard,
                                contentColor = TextPrimary
                            ),
                            contentPadding = PaddingValues(horizontal = 6.dp)
                        ) {
                            Text(
                                text = "$num $lbl",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                style = C3TabularNumberStyle,
                                maxLines = 1
                            )
                        }
                    }
                }
            }

            FaqItem(
                question = "¿Cómo funciona el PIN de coacción (9110)?",
                answer = "Si alguien te obliga a abrir la aplicación, al ingresar tu PIN de coacción la pantalla simulará apagarse mientras envía una alerta silenciosa de máxima prioridad a Central C3.",
                initialExpanded = true
            )

            FaqItem(
                question = "¿Qué pasa si no tengo internet al tocar SOS?",
                answer = "Cuando no hay datos móviles ni Wi-Fi, Vecino Seguro almacena o remite el respaldo de emergencia para garantizar la atención apenas exista conectividad o vía SMS de respaldo."
            )

            FaqItem(
                question = "¿Cómo actualizo mi dirección o teléfono?",
                answer = "Por validación de identidad municipal, escribe a seguridad@munichaclacayo.gob.pe indicando tu número de DNI y tu nuevo domicilio o teléfono."
            )
        }
    }
}

@Composable
fun FaqItem(
    question: String,
    answer: String,
    initialExpanded: Boolean = false
) {
    var expanded by remember { mutableStateOf(initialExpanded) }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { expanded = !expanded },
        color = SurfaceCard,
        shape = C3Shapes.Card,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Card
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = question,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = TextPrimary,
                    modifier = Modifier.weight(1f)
                )
                Icon(
                    imageVector = if (expanded) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                    contentDescription = null,
                    tint = TextSecondary
                )
            }
            if (expanded) {
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = answer,
                    fontSize = 13.sp,
                    color = TextSecondary,
                    lineHeight = 19.sp
                )
            }
        }
    }
}

private fun sendEmail(context: Context, email: String) {
    val intent = Intent(Intent.ACTION_SENDTO).apply {
        data = Uri.parse("mailto:$email")
        putExtra(Intent.EXTRA_SUBJECT, "Soporte Técnico - Chaclacayo Seguro")
    }
    try {
        context.startActivity(intent)
    } catch (e: Exception) {
        e.printStackTrace()
    }
}
