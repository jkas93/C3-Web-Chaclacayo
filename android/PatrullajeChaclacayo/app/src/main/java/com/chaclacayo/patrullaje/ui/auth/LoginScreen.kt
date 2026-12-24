package com.chaclacayo.patrullaje.ui.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Security
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.patrullaje.ui.theme.*

@Composable
fun LoginScreen(
    onNavigateToHome: () -> Unit,
    viewModel: LoginViewModel = hiltViewModel()
) {
    val uiState by viewModel.uiState.collectAsState()

    Column(Modifier.fillMaxSize().background(BackgroundDark)) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(start = 28.dp, end = 28.dp, top = 54.dp, bottom = 28.dp)
        ) {
            Surface(shape = CircleShape, color = C3Cyan.copy(alpha = 0.12f)) {
                Icon(Icons.Filled.Security, contentDescription = null, tint = C3Cyan, modifier = Modifier.padding(13.dp).size(30.dp))
            }
            Spacer(Modifier.height(22.dp))
            Text("C3 PATRULLAJE", color = androidx.compose.ui.graphics.Color.White, fontSize = 27.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(5.dp))
            Text("Acceso operativo · Personal autorizado", color = TextMuted, fontSize = 14.sp)
        }

        Surface(
            modifier = Modifier.fillMaxWidth().weight(1f),
            shape = C3Shapes.Panel,
            color = SurfaceDark,
            border = BorderStroke(1.dp, BorderDark)
        ) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 28.dp, vertical = 34.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("Iniciar turno", color = androidx.compose.ui.graphics.Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(6.dp))
                Text("Identifícate para recibir misiones y enviar telemetría.", color = TextMuted, fontSize = 13.sp, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(28.dp))

                OutlinedTextField(
                    value = uiState.email,
                    onValueChange = viewModel::onEmailChanged,
                    label = { Text("Correo institucional") },
                    leadingIcon = { Icon(Icons.Filled.Badge, contentDescription = null) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = C3Shapes.Control,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = C3Cyan,
                        unfocusedBorderColor = BorderDark,
                        focusedTextColor = androidx.compose.ui.graphics.Color.White,
                        unfocusedTextColor = androidx.compose.ui.graphics.Color.White,
                        focusedLabelColor = C3Cyan,
                        unfocusedLabelColor = TextMuted,
                        focusedLeadingIconColor = C3Cyan,
                        unfocusedLeadingIconColor = TextMuted
                    )
                )
                Spacer(Modifier.height(16.dp))
                OutlinedTextField(
                    value = uiState.password,
                    onValueChange = viewModel::onPasswordChanged,
                    label = { Text("Contraseña") },
                    leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = C3Shapes.Control,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = C3Cyan,
                        unfocusedBorderColor = BorderDark,
                        focusedTextColor = androidx.compose.ui.graphics.Color.White,
                        unfocusedTextColor = androidx.compose.ui.graphics.Color.White,
                        focusedLabelColor = C3Cyan,
                        unfocusedLabelColor = TextMuted,
                        focusedLeadingIconColor = C3Cyan,
                        unfocusedLeadingIconColor = TextMuted
                    )
                )

                uiState.error?.let {
                    Spacer(Modifier.height(16.dp))
                    Text(it, color = AlertRed, fontSize = 13.sp, modifier = Modifier.fillMaxWidth())
                }

                Spacer(Modifier.height(28.dp))
                Button(
                    onClick = { viewModel.login(onNavigateToHome) },
                    modifier = Modifier.fillMaxWidth().height(56.dp),
                    enabled = !uiState.isLoading,
                    shape = C3Shapes.Control,
                    colors = ButtonDefaults.buttonColors(containerColor = C3Cyan, contentColor = Navy900)
                ) {
                    if (uiState.isLoading) {
                        CircularProgressIndicator(color = Navy900, modifier = Modifier.size(24.dp), strokeWidth = 3.dp)
                    } else {
                        Text("Iniciar turno", fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                    }
                }
                Spacer(Modifier.height(18.dp))
                Text("La ubicación se comparte únicamente durante el turno operativo.", color = TextMuted, fontSize = 12.sp)
            }
        }
    }
}
