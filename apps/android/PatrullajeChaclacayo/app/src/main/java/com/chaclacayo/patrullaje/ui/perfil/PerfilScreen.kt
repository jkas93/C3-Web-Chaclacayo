package com.chaclacayo.patrullaje.ui.perfil

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocalPolice
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.compose.foundation.clickable
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.draw.clip
import coil.compose.AsyncImage
import android.graphics.ImageDecoder
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import com.chaclacayo.patrullaje.ui.theme.AlertRed
import com.chaclacayo.patrullaje.ui.theme.BackgroundDark
import com.chaclacayo.patrullaje.ui.theme.BorderDark
import com.chaclacayo.patrullaje.ui.theme.C3Cyan
import com.chaclacayo.patrullaje.ui.theme.Navy900
import com.chaclacayo.patrullaje.ui.theme.PrimaryBlue
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SurfaceDark
import com.chaclacayo.patrullaje.ui.theme.SurfaceRaised
import com.chaclacayo.patrullaje.ui.theme.TextMuted
import com.chaclacayo.patrullaje.ui.theme.WarningOrange

@Composable
fun PerfilScreen(
    onNavigateOut: () -> Unit,
    viewModel: PerfilViewModel = hiltViewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    val scrollState = rememberScrollState()
    var showLogoutDialog by remember { mutableStateOf(false) }
    var showChangePinDialog by remember { mutableStateOf(false) }
    var newPin by remember { mutableStateOf("") }
    val context = LocalContext.current

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            try {
                val bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    val source = ImageDecoder.createSource(context.contentResolver, uri)
                    ImageDecoder.decodeBitmap(source)
                } else {
                    @Suppress("DEPRECATION")
                    MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
                }
                viewModel.uploadProfilePhoto(bitmap)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    if (showChangePinDialog) {
        AlertDialog(
            onDismissRequest = { 
                showChangePinDialog = false
                viewModel.clearPinMessage()
            },
            title = { Text("Cambiar PIN de Acceso", fontWeight = FontWeight.Bold) },
            text = {
                Column {
                    Text("Ingrese su nuevo PIN o contraseña:")
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = newPin,
                        onValueChange = { newPin = it },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (uiState.pinChangeMessage != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = uiState.pinChangeMessage!!,
                            color = if (uiState.pinChangeMessage!!.startsWith("Error")) Color.Red else Color(0xFF4CAF50),
                            fontSize = 12.sp
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        if (newPin.isNotBlank()) {
                            viewModel.changePin(newPin)
                        }
                    },
                    enabled = !uiState.isChangingPin && newPin.isNotBlank()
                ) {
                    if (uiState.isChangingPin) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), color = Color(0xFF1976D2))
                    } else {
                        Text("CAMBIAR", fontWeight = FontWeight.Bold, color = Color(0xFF1976D2))
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = { 
                    showChangePinDialog = false 
                    viewModel.clearPinMessage()
                }) {
                    Text("CANCELAR", color = Color.Gray)
                }
            }
        )
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            title = { Text("Finalizar Turno", fontWeight = FontWeight.Bold) },
            text = { Text("¿Está seguro que desea finalizar su turno y cerrar sesión? Dejará de recibir alertas de emergencia.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        showLogoutDialog = false
                        viewModel.logout(onNavigateOut)
                    }
                ) {
                    Text("SÍ, FINALIZAR", color = Color(0xFFE02828), fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) {
                    Text("CANCELAR", color = Color.Gray)
                }
            }
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundDark)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(260.dp)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(Navy900, PrimaryBlue, BackgroundDark)
                    )
                )
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 24.dp)
                .verticalScroll(scrollState),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(64.dp))

            // Avatar
            Surface(
                shape = CircleShape,
                color = Color.White,
                shadowElevation = 8.dp,
                modifier = Modifier
                    .size(120.dp)
                    .clickable { photoPickerLauncher.launch("image/*") }
            ) {
                Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
                    if (uiState.fotoUrl != null) {
                        AsyncImage(
                            model = uiState.fotoUrl,
                            contentDescription = "Avatar",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize().clip(CircleShape)
                        )
                    } else {
                        Icon(
                            Icons.Default.Person,
                            contentDescription = "Avatar",
                            modifier = Modifier.size(80.dp),
                            tint = Color.LightGray
                        )
                    }
                    if (uiState.isUploadingPhoto) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color.Black.copy(alpha = 0.4f)),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                        }
                    } else {
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .offset(x = (-4).dp, y = (-4).dp)
                                .size(28.dp)
                                .background(Color(0xFF1976D2), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.PhotoCamera, contentDescription = "Cambiar Foto", tint = Color.White, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Nombre y Rango
            Text(
                text = uiState.nombre.uppercase(),
                fontSize = 24.sp,
                fontWeight = FontWeight.ExtraBold,
                color = Color.White
            )
            Text(
                text = "C3 PATRULLAJE - ${uiState.tipoServicio}",
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = Color.White.copy(alpha = 0.9f)
            )

            Spacer(modifier = Modifier.height(32.dp))

            // Tarjeta de Identidad y Unidad
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = SurfaceDark,
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderDark),
                shadowElevation = 8.dp
            ) {
                Column(modifier = Modifier.padding(24.dp)) {
                    Text("DATOS OPERATIVOS", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextMuted)
                    Spacer(modifier = Modifier.height(16.dp))

                    ProfileRowItem(label = "CIP / Identificación", value = uiState.cip)
                    HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = BorderDark)
                    ProfileRowItem(label = "Unidad Asignada", value = uiState.unidad)
                    HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = BorderDark)
                    ProfileRowItem(label = "Placa del Vehículo", value = uiState.placa)
                }
            }

            uiState.photoMessage?.let { msg ->
                Spacer(modifier = Modifier.height(12.dp))
                Text(msg, color = AlertRed, fontSize = 12.sp)
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Tarjeta de Productividad
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = SurfaceDark,
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderDark),
                shadowElevation = 8.dp
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(24.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("EMERGENCIAS", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextMuted)
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("${uiState.emergenciasAtendidasHoy}", fontSize = 32.sp, fontWeight = FontWeight.ExtraBold, color = C3Cyan)
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("ESTADO", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextMuted)
                        Spacer(modifier = Modifier.height(8.dp))
                        val estadoColor = if (uiState.estado == "DISPONIBLE") SuccessGreen else if (uiState.estado == "EN_SERVICIO") WarningOrange else TextMuted
                        Text(uiState.estado.replace("_", " "), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = estadoColor, modifier = Modifier.padding(top = 10.dp))
                    }
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            // Botón Cambiar PIN
            Button(
                onClick = {
                    newPin = ""
                    viewModel.clearPinMessage()
                    showChangePinDialog = true
                },
                modifier = Modifier.fillMaxWidth().height(56.dp),
                colors = ButtonDefaults.buttonColors(containerColor = SurfaceRaised),
                shape = RoundedCornerShape(16.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, BorderDark)
            ) {
                Icon(Icons.Default.Lock, contentDescription = null, tint = C3Cyan)
                Spacer(modifier = Modifier.width(12.dp))
                Text("CAMBIAR PIN DE ACCESO", color = Color.White, fontWeight = FontWeight.Bold)
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Botón de Cierre de Sesión Seguro
            Button(
                onClick = { showLogoutDialog = true },
                modifier = Modifier.fillMaxWidth().height(64.dp),
                colors = ButtonDefaults.buttonColors(containerColor = AlertRed),
                shape = RoundedCornerShape(16.dp),
                elevation = ButtonDefaults.buttonElevation(defaultElevation = 4.dp)
            ) {
                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, tint = Color.White)
                Spacer(modifier = Modifier.width(12.dp))
                Text("FINALIZAR TURNO Y SALIR", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
            }

            Spacer(modifier = Modifier.height(64.dp))
        }
    }
}

@Composable
fun ProfileRowItem(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, color = TextMuted, fontSize = 14.sp, fontWeight = FontWeight.Medium)
        Text(text = value, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}
