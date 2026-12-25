package com.chaclacayo.patrullaje.ui.perfil

import android.graphics.ImageDecoder
import android.os.Build
import android.provider.MediaStore
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import coil.compose.AsyncImage
import com.chaclacayo.patrullaje.ui.theme.AlertRedSoft
import com.chaclacayo.patrullaje.ui.theme.AlertRedText
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderInput
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.BrandSoft
import com.chaclacayo.patrullaje.ui.theme.C3DisplayNumberStyle
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.C3TabularNumberStyle
import com.chaclacayo.patrullaje.ui.theme.StateCancelled
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SuccessGreenSoft
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.SurfaceInput
import com.chaclacayo.patrullaje.ui.theme.SurfaceSubtle
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.theme.WarningAmberSoft
import com.chaclacayo.patrullaje.ui.theme.WarningText
import com.chaclacayo.patrullaje.ui.theme.resolvePatrolServiceMeta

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
    var showPinText by remember { mutableStateOf(false) }
    val context = LocalContext.current
    val serviceMeta = resolvePatrolServiceMeta(uiState.tipoServicio.ifBlank { "POLICIA" })

    LaunchedEffect(uiState.pinChangeMessage) {
        if (uiState.pinChangeMessage == "PIN actualizado correctamente") {
            Toast.makeText(context, "PIN actualizado correctamente", Toast.LENGTH_SHORT).show()
            newPin = ""
            showPinText = false
            showChangePinDialog = false
            viewModel.clearPinMessage()
        }
    }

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
        val trimmedPin = newPin.trim()
        val pinValid = trimmedPin.length >= 6
        AlertDialog(
            onDismissRequest = {
                showChangePinDialog = false
                viewModel.clearPinMessage()
            },
            containerColor = SurfaceCard,
            shape = C3Shapes.Panel,
            titleContentColor = TextPrimary,
            textContentColor = TextSecondary,
            title = { Text("Cambiar PIN de acceso", fontWeight = FontWeight.ExtraBold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Ingrese su nueva contraseña o PIN (mínimo 6 caracteres):", fontSize = 13.5.sp)
                    OutlinedTextField(
                        value = newPin,
                        onValueChange = { newPin = it },
                        placeholder = { Text("Mínimo 6 caracteres", color = TextSecondary, fontSize = 14.sp) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        visualTransformation = if (showPinText) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(
                                onClick = { showPinText = !showPinText },
                                modifier = Modifier.size(48.dp)
                            ) {
                                Icon(
                                    imageVector = if (showPinText) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = if (showPinText) "Ocultar PIN" else "Mostrar PIN",
                                    tint = TextSecondary
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = C3Shapes.Control,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Color.White,
                            unfocusedContainerColor = SurfaceInput,
                            focusedBorderColor = BrandPrimary,
                            unfocusedBorderColor = BorderInput,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary,
                            cursorColor = BrandPrimary
                        )
                    )
                    if (newPin.isNotEmpty() && !pinValid) {
                        Text("Debe tener al menos 6 caracteres.", color = WarningText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    uiState.pinChangeMessage?.let { msg ->
                        Text(
                            text = msg,
                            color = if (msg.startsWith("Error")) AlertRedText else SuccessGreen,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { if (pinValid) viewModel.changePin(trimmedPin) },
                    enabled = !uiState.isChangingPin && pinValid
                ) {
                    if (uiState.isChangingPin) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), color = BrandPrimary, strokeWidth = 2.dp)
                    } else {
                        Text("Cambiar", fontWeight = FontWeight.Bold, color = BrandPrimary)
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    showChangePinDialog = false
                    viewModel.clearPinMessage()
                }) {
                    Text("Cancelar", color = TextSecondary, fontWeight = FontWeight.Bold)
                }
            }
        )
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            containerColor = SurfaceCard,
            shape = C3Shapes.Panel,
            titleContentColor = TextPrimary,
            textContentColor = TextSecondary,
            title = { Text("Finalizar turno", fontWeight = FontWeight.ExtraBold) },
            text = { Text("¿Está seguro que desea finalizar su turno y cerrar sesión? Dejará de recibir alertas de emergencia.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        showLogoutDialog = false
                        viewModel.logout(onNavigateOut)
                    }
                ) {
                    Text("Sí, finalizar", color = AlertRedText, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) {
                    Text("Cancelar", color = TextSecondary, fontWeight = FontWeight.Bold)
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
            .statusBarsPadding()
            .navigationBarsPadding()
            .verticalScroll(scrollState)
            .padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Cabecera limpia con foto interactiva
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 2.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(15.dp)
        ) {
            Box(modifier = Modifier.size(76.dp)) {
                Surface(
                    shape = CircleShape,
                    color = BrandSoft,
                    border = BorderStroke(2.dp, BrandPrimary),
                    modifier = Modifier
                        .fillMaxSize()
                        .clickable { photoPickerLauncher.launch("image/*") }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        if (uiState.fotoUrl != null) {
                            AsyncImage(
                                model = uiState.fotoUrl,
                                contentDescription = "Foto del efectivo operativo",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize().clip(CircleShape)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.Person,
                                contentDescription = "Foto del efectivo operativo",
                                modifier = Modifier.size(38.dp),
                                tint = BrandPrimary
                            )
                        }
                        if (uiState.isUploadingPhoto) {
                            Box(
                                modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.45f)),
                                contentAlignment = Alignment.Center
                            ) {
                                CircularProgressIndicator(color = Color.White, modifier = Modifier.size(22.dp), strokeWidth = 2.dp)
                            }
                        }
                    }
                }

                if (!uiState.isUploadingPhoto) {
                    Surface(
                        shape = CircleShape,
                        color = BrandPrimary,
                        border = BorderStroke(2.dp, BgApp),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .offset(x = 2.dp, y = 2.dp)
                            .size(26.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Default.PhotoCamera,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(13.dp)
                            )
                        }
                    }
                }
            }

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = uiState.nombre.ifBlank { "Efectivo C3" },
                    style = MaterialTheme.typography.titleLarge,
                    fontSize = 21.sp,
                    color = TextPrimary
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "C3 Patrullaje · ${serviceMeta.label}",
                    fontSize = 13.5.sp,
                    color = TextSecondary
                )
            }
        }

        // Tira compacta de productividad (3 columnas alineadas)
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Card,
            color = SurfaceCard,
            border = BorderStroke(1.dp, BorderSubtle),
            shadowElevation = 3.dp
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min)
                    .padding(vertical = 16.dp, horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "EMERGENCIAS",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    Text(
                        text = "${uiState.emergenciasAtendidasHoy}",
                        style = C3DisplayNumberStyle,
                        fontSize = 26.sp,
                        color = BrandPrimary
                    )
                }

                Box(Modifier.width(1.dp).fillMaxHeight().background(BorderSubtle))

                Column(
                    modifier = Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "FRENADAS",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    Text(
                        text = "${uiState.frenadasBruscasTotales}",
                        style = C3DisplayNumberStyle,
                        fontSize = 26.sp,
                        color = if (uiState.frenadasBruscasTotales > 0) WarningText else SuccessGreen
                    )
                }

                Box(Modifier.width(1.dp).fillMaxHeight().background(BorderSubtle))

                Column(
                    modifier = Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "ESTADO",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    val (statusBg, statusFg, statusText) = when (uiState.estado) {
                        "DISPONIBLE" -> Triple(SuccessGreenSoft, SuccessGreen, "Disponible")
                        "EN_SERVICIO" -> Triple(WarningAmberSoft, WarningText, "En servicio")
                        else -> Triple(SurfaceSubtle, StateCancelled, "Inactivo")
                    }
                    Surface(shape = C3Shapes.Pill, color = statusBg) {
                        Text(
                            text = statusText,
                            color = statusFg,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                        )
                    }
                }
            }
        }

        // Lista agrupada de identidad y unidad
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Card,
            color = SurfaceCard,
            border = BorderStroke(1.dp, BorderSubtle),
            shadowElevation = 3.dp
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                ProfileRowItem(label = "CIP / Identificación", value = uiState.cip, tabular = true)
                HorizontalDivider(modifier = Modifier.padding(horizontal = 18.dp), color = BorderSubtle)
                ProfileRowItem(label = "Unidad asignada", value = uiState.unidad, tabular = true)
                HorizontalDivider(modifier = Modifier.padding(horizontal = 18.dp), color = BorderSubtle)
                ProfileRowItem(label = "Placa del vehículo", value = uiState.placa, tabular = true)
            }
        }

        uiState.photoMessage?.let { msg ->
            Surface(
                shape = C3Shapes.Control,
                color = AlertRedSoft,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = msg,
                    color = AlertRedText,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                )
            }
        }

        Spacer(modifier = Modifier.weight(1f, fill = false))

        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Button(
                onClick = {
                    newPin = ""
                    showPinText = false
                    viewModel.clearPinMessage()
                    showChangePinDialog = true
                },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                shape = C3Shapes.Pill,
                colors = ButtonDefaults.buttonColors(
                    containerColor = SurfaceSubtle,
                    contentColor = TextPrimary
                ),
                elevation = null
            ) {
                Icon(Icons.Default.Lock, contentDescription = null, tint = BrandPrimary, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(10.dp))
                Text("Cambiar PIN de acceso", fontWeight = FontWeight.Bold, fontSize = 14.5.sp)
            }

            Button(
                onClick = { showLogoutDialog = true },
                modifier = Modifier.fillMaxWidth().height(54.dp),
                shape = C3Shapes.Pill,
                colors = ButtonDefaults.buttonColors(
                    containerColor = AlertRedSoft,
                    contentColor = AlertRedText
                ),
                elevation = null
            ) {
                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, tint = AlertRedText, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(10.dp))
                Text("Finalizar turno y salir", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
            }
        }
    }
}

@Composable
fun ProfileRowItem(label: String, value: String, tabular: Boolean = false) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 18.dp, vertical = 15.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            color = TextSecondary,
            fontSize = 13.5.sp,
            fontWeight = FontWeight.Medium
        )
        Text(
            text = value,
            color = TextPrimary,
            fontSize = 14.5.sp,
            fontWeight = FontWeight.Bold,
            style = if (tabular) C3TabularNumberStyle else MaterialTheme.typography.bodyLarge
        )
    }
}
