package com.chaclacayo.vecino.ui.auth

import android.widget.Toast
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Backspace
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Security
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.ui.theme.*

@Composable
fun PinVerificationScreen(
    onSuccess: () -> Unit,
    onCoaccion: () -> Unit,
    viewModel: PinVerificationViewModel = hiltViewModel()
) {
    var pin by remember { mutableStateOf("") }
    val context = LocalContext.current
    val pinState by viewModel.pinState.collectAsState()

    LaunchedEffect(pin) {
        if (pin.length == 4) viewModel.verifyPin(pin, context)
    }

    LaunchedEffect(pinState) {
        when (pinState) {
            is PinState.SuccessNormal -> onSuccess()
            is PinState.SuccessCoaccion -> onCoaccion()
            is PinState.Error -> {
                Toast.makeText(context, (pinState as PinState.Error).message, Toast.LENGTH_SHORT).show()
                pin = ""
                viewModel.resetState()
            }
            else -> Unit
        }
    }

    Column(Modifier.fillMaxSize().background(BackgroundLight)) {
        Surface(color = Navy900, modifier = Modifier.fillMaxWidth().height(112.dp)) {
            Row(
                modifier = Modifier.fillMaxSize().padding(horizontal = 24.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(shape = CircleShape, color = C3Cyan.copy(alpha = 0.12f)) {
                    Icon(
                        Icons.Filled.Security,
                        contentDescription = null,
                        tint = C3Cyan,
                        modifier = Modifier.padding(12.dp).size(28.dp)
                    )
                }
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("C3 CHACLACAYO", color = White, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    Text("Acceso protegido", color = White.copy(alpha = 0.72f), fontSize = 13.sp)
                }
            }
        }

        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Surface(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp),
                shape = C3Shapes.Panel,
                color = White,
                border = BorderStroke(1.dp, BorderColor),
                shadowElevation = 3.dp
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 26.dp)
                ) {
                    Surface(shape = CircleShape, color = C3CyanSoft) {
                        Icon(
                            Icons.Filled.Lock,
                            contentDescription = null,
                            tint = PrimaryBlue,
                            modifier = Modifier.padding(12.dp).size(28.dp)
                        )
                    }
                    Spacer(Modifier.height(14.dp))
                    Text("Ingresa tu PIN", fontSize = 24.sp, color = TextPrimary, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text("Introduce tu código de 4 dígitos", fontSize = 14.sp, color = TextSecondary)
                    Spacer(Modifier.height(28.dp))

                    Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
                        repeat(4) { index ->
                            val dotColor by animateColorAsState(
                                targetValue = if (index < pin.length) PrimaryBlue else BorderColor,
                                label = "pinDotColor"
                            )
                            Box(Modifier.size(16.dp).background(dotColor, CircleShape))
                        }
                    }

                    Spacer(Modifier.height(28.dp))
                    val keys = listOf(
                        listOf("1", "2", "3"),
                        listOf("4", "5", "6"),
                        listOf("7", "8", "9"),
                        listOf("", "0", "DEL")
                    )
                    val haptic = androidx.compose.ui.platform.LocalHapticFeedback.current

                    keys.forEach { row ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
                            horizontalArrangement = Arrangement.SpaceEvenly
                        ) {
                            row.forEach { key ->
                                if (key.isEmpty()) {
                                    Spacer(Modifier.size(64.dp))
                                } else {
                                    Surface(
                                        onClick = {
                                            haptic.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.TextHandleMove)
                                            if (key == "DEL") {
                                                if (pin.isNotEmpty()) pin = pin.dropLast(1)
                                            } else if (pin.length < 4) {
                                                pin += key
                                            }
                                        },
                                        modifier = Modifier.size(64.dp),
                                        shape = CircleShape,
                                        color = if (key == "DEL") White else SurfaceSubtle,
                                        border = if (key == "DEL") null else BorderStroke(1.dp, BorderColor)
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            if (key == "DEL") {
                                                Icon(
                                                    Icons.AutoMirrored.Filled.Backspace,
                                                    contentDescription = "Borrar último dígito",
                                                    tint = TextSecondary,
                                                    modifier = Modifier.size(26.dp)
                                                )
                                            } else {
                                                Text(key, fontSize = 28.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
