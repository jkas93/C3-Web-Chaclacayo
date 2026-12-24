package com.chaclacayo.vecino.ui.perfil.options

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.ui.theme.AlertRed

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CambiarContrasenaScreen(
    onBack: () -> Unit,
    viewModel: CambiarContrasenaViewModel = hiltViewModel()
) {
    var currentPin by remember { mutableStateOf("") }
    var newPin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }

    val uiState by viewModel.uiState.collectAsState()

    // Manejar el estado de éxito
    LaunchedEffect(uiState) {
        if (uiState is CambiarPinState.Success) {
            viewModel.resetState()
            onBack()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Cambiar mi PIN", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Regresar")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.White,
                    titleContentColor = Color(0xFF1E293B)
                )
            )
        },
        containerColor = Color(0xFFF8FAFC)
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "Por seguridad, ingresa tu PIN actual y luego ingresa tu nuevo PIN de 4 dígitos.",
                color = Color.Gray,
                fontSize = 14.sp,
                modifier = Modifier.padding(bottom = 24.dp)
            )

            OutlinedTextField(
                value = currentPin,
                onValueChange = { if (it.length <= 4) currentPin = it.filter { char -> char.isDigit() } },
                label = { Text("PIN Actual") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            )
            
            Spacer(modifier = Modifier.height(16.dp))

            OutlinedTextField(
                value = newPin,
                onValueChange = { if (it.length <= 4) newPin = it.filter { char -> char.isDigit() } },
                label = { Text("Nuevo PIN") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            )

            Spacer(modifier = Modifier.height(16.dp))

            OutlinedTextField(
                value = confirmPin,
                onValueChange = { if (it.length <= 4) confirmPin = it.filter { char -> char.isDigit() } },
                label = { Text("Confirmar Nuevo PIN") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp)
            )

            Spacer(modifier = Modifier.height(24.dp))

            if (uiState is CambiarPinState.Error) {
                Text(
                    text = (uiState as CambiarPinState.Error).message,
                    color = AlertRed,
                    fontSize = 14.sp,
                    modifier = Modifier.padding(bottom = 16.dp)
                )
            }

            Button(
                onClick = {
                    if (newPin != confirmPin) {
                        // Podríamos mandar esto al viewModel o validarlo aquí
                    }
                    if (newPin.length == 4 && confirmPin == newPin) {
                        viewModel.updatePin(currentPin, newPin)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp),
                enabled = currentPin.length == 4 && newPin.length == 4 && confirmPin.length == 4 && uiState !is CambiarPinState.Loading,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0F3A7A))
            ) {
                if (uiState is CambiarPinState.Loading) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                } else {
                    Text("ACTUALIZAR PIN", fontWeight = FontWeight.Bold)
                }
            }
            
            if (newPin.isNotEmpty() && confirmPin.isNotEmpty() && newPin != confirmPin) {
                Spacer(modifier = Modifier.height(8.dp))
                Text("Los PINs nuevos no coinciden", color = AlertRed, fontSize = 12.sp)
            }
        }
    }
}
