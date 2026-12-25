package com.chaclacayo.vecino.ui.perfil

import android.content.Intent
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import coil.compose.AsyncImage
import com.chaclacayo.vecino.data.model.Usuario
import com.chaclacayo.vecino.ui.theme.AlertRed
import com.chaclacayo.vecino.ui.theme.AlertRedSoft
import com.chaclacayo.vecino.ui.theme.AlertRedText
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.C3TabularNumberStyle
import com.chaclacayo.vecino.ui.theme.SuccessGreen
import com.chaclacayo.vecino.ui.theme.SuccessGreenSoft
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceSubtle
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary

@Composable
fun PerfilScreen(
    onLogout: () -> Unit,
    onNavigateToPassword: () -> Unit,
    onNavigateToNotifications: () -> Unit,
    onNavigateToPrivacy: () -> Unit,
    onNavigateToSupport: () -> Unit,
    viewModel: PerfilViewModel = hiltViewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    var showLogoutConfirm by remember { mutableStateOf(false) }

    if (showLogoutConfirm) {
        AlertDialog(
            onDismissRequest = { showLogoutConfirm = false },
            containerColor = SurfaceCard,
            title = { Text("¿Cerrar sesión en este equipo?", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                Text(
                    "Necesitarás ingresar nuevamente tu DNI y clave personal para enviar alertas SOS.",
                    color = TextSecondary
                )
            },
            dismissButton = {
                TextButton(onClick = { showLogoutConfirm = false }) {
                    Text("Cancelar", color = TextSecondary)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        showLogoutConfirm = false
                        onLogout()
                    },
                    shape = C3Shapes.Control,
                    colors = ButtonDefaults.buttonColors(containerColor = AlertRed, contentColor = BrandInkOnPrimary)
                ) {
                    Text("Sí, salir", fontWeight = FontWeight.SemiBold)
                }
            }
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
            .statusBarsPadding()
    ) {
        when (val state = uiState) {
            is PerfilUiState.Loading -> {
                CircularProgressIndicator(modifier = Modifier.align(Alignment.Center), color = BrandPrimary)
            }
            is PerfilUiState.Error -> {
                Column(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(text = state.message, color = AlertRedText, textAlign = TextAlign.Center)
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(
                        onClick = { viewModel.loadUserProfile() },
                        shape = C3Shapes.Control,
                        colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = BrandInkOnPrimary)
                    ) {
                        Text("Reintentar")
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedButton(onClick = { showLogoutConfirm = true }, shape = C3Shapes.Control) {
                        Text("Cerrar sesión", color = AlertRedText)
                    }
                }
            }
            is PerfilUiState.Success -> {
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

                PerfilContent(
                    usuario = state.usuario,
                    isUploadingPhoto = state.isUploadingPhoto,
                    onLogout = { showLogoutConfirm = true },
                    onNavigateToPassword = onNavigateToPassword,
                    onNavigateToNotifications = onNavigateToNotifications,
                    onNavigateToPrivacy = onNavigateToPrivacy,
                    onNavigateToSupport = onNavigateToSupport,
                    onChangePhotoClick = { photoPickerLauncher.launch("image/*") },
                    onCallEmergencyContact = { phone ->
                        context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone")))
                    }
                )
            }
        }
    }
}

@Composable
fun PerfilContent(
    usuario: Usuario,
    isUploadingPhoto: Boolean,
    onLogout: () -> Unit,
    onNavigateToPassword: () -> Unit,
    onNavigateToNotifications: () -> Unit,
    onNavigateToPrivacy: () -> Unit,
    onNavigateToSupport: () -> Unit,
    onChangePhotoClick: () -> Unit,
    onCallEmergencyContact: (String) -> Unit = {}
) {
    val initials = remember(usuario.nombre) {
        usuario.nombre
            .trim()
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
            .take(2)
            .joinToString("") { it.first().uppercaseChar().toString() }
            .ifEmpty { "VC" }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Tarjeta de Identidad del Vecino
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Card,
            color = SurfaceCard,
            border = BorderStroke(C3Border.Subtle, BorderColor),
            shadowElevation = C3Elevation.Float
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(contentAlignment = Alignment.BottomEnd) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(BrandPrimary)
                            .clickable(onClick = onChangePhotoClick),
                        contentAlignment = Alignment.Center
                    ) {
                        if (usuario.fotoUrl != null) {
                            AsyncImage(
                                model = usuario.fotoUrl,
                                contentDescription = "Avatar",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Text(
                                text = initials,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandInkOnPrimary
                            )
                        }
                        if (isUploadingPhoto) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(Color.Black.copy(alpha = 0.45f)),
                                contentAlignment = Alignment.Center
                            ) {
                                CircularProgressIndicator(color = BrandInkOnPrimary, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                            }
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = SurfaceCard,
                        border = BorderStroke(C3Border.Subtle, BorderColor),
                        shadowElevation = C3Elevation.Card,
                        modifier = Modifier
                            .size(20.dp)
                            .clickable(onClick = onChangePhotoClick)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Icons.Outlined.Edit, contentDescription = "Editar foto", tint = TextPrimary, modifier = Modifier.size(12.dp))
                        }
                    }
                }

                Spacer(Modifier.width(14.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = usuario.nombre.ifEmpty { "Vecino Chaclacayo" },
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = "DNI ${usuario.dni} · ${usuario.telefono.ifEmpty { "Sin teléfono" }}",
                        fontSize = 11.5.sp,
                        color = TextSecondary,
                        style = C3TabularNumberStyle
                    )
                    Spacer(Modifier.height(6.dp))
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = SuccessGreenSoft
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Verified,
                                contentDescription = null,
                                tint = SuccessGreen,
                                modifier = Modifier.size(12.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = "Cuenta vecinal verificada",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = SuccessGreen
                            )
                        }
                    }
                }
            }
        }

        // 2. Información registrada
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            SectionTitle("INFORMACIÓN REGISTRADA")
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(C3Border.Subtle, BorderColor),
                shadowElevation = C3Elevation.Float
            ) {
                Column(modifier = Modifier.padding(horizontal = 15.dp)) {
                    KeyValueRow(label = "Domicilio", value = usuario.direccion.ifEmpty { "No registrado" })
                    HorizontalDivider(color = BorderColor)
                    KeyValueRow(label = "Correo", value = usuario.correo.ifEmpty { "No registrado" })
                    HorizontalDivider(color = BorderColor)
                    KeyValueRow(label = "Nacimiento", value = usuario.fechaNacimiento.ifEmpty { "No registrado" }, tabular = true)
                }
            }
        }

        // 3. Contacto de emergencia
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            SectionTitle("CONTACTO DE EMERGENCIA")
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(C3Border.Subtle, BorderColor),
                shadowElevation = C3Elevation.Float
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 15.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = usuario.contactoEmergenciaNombre.ifEmpty { "No registrado" },
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Text(
                            text = usuario.contactoEmergenciaTelefono.ifEmpty { "Sin número registrado" },
                            fontSize = 12.sp,
                            color = TextSecondary,
                            style = C3TabularNumberStyle
                        )
                    }
                    if (usuario.contactoEmergenciaTelefono.isNotBlank()) {
                        Button(
                            onClick = { onCallEmergencyContact(usuario.contactoEmergenciaTelefono) },
                            shape = C3Shapes.Control,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = SurfaceSubtle,
                                contentColor = TextPrimary
                            ),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                            modifier = Modifier.height(40.dp)
                        ) {
                            Text("Llamar", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }

        // 4. Seguridad y preferencias
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            SectionTitle("SEGURIDAD Y PREFERENCIAS")
            Surface(
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(C3Border.Subtle, BorderColor),
                shadowElevation = C3Elevation.Float,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(vertical = 3.dp)) {
                    ActionRow(icon = Icons.Outlined.Lock, label = "Cambiar PIN rápido", onClick = onNavigateToPassword)
                    HorizontalDivider(color = BorderColor, modifier = Modifier.padding(horizontal = 14.dp))
                    ActionRow(icon = Icons.Outlined.Notifications, label = "Notificaciones", onClick = onNavigateToNotifications)
                    HorizontalDivider(color = BorderColor, modifier = Modifier.padding(horizontal = 14.dp))
                    ActionRow(icon = Icons.Outlined.Shield, label = "Privacidad y datos", onClick = onNavigateToPrivacy)
                    HorizontalDivider(color = BorderColor, modifier = Modifier.padding(horizontal = 14.dp))
                    ActionRow(icon = Icons.AutoMirrored.Filled.HelpOutline, label = "Soporte municipal C3", onClick = onNavigateToSupport)
                }
            }
        }

        // 5. Cerrar sesión
        Button(
            onClick = onLogout,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = C3Shapes.Control,
            colors = ButtonDefaults.buttonColors(
                containerColor = AlertRedSoft,
                contentColor = AlertRedText
            ),
            border = BorderStroke(1.dp, AlertRedText.copy(alpha = 0.18f))
        ) {
            Text("Cerrar sesión", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        }

        Spacer(
            modifier = Modifier
                .navigationBarsPadding()
                .height(92.dp)
        )
    }
}

@Composable
private fun SectionTitle(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.labelSmall,
        color = TextMuted,
        modifier = Modifier.padding(start = 4.dp)
    )
}

@Composable
private fun KeyValueRow(label: String, value: String, tabular: Boolean = false) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, fontSize = 12.5.sp, color = TextSecondary)
        Spacer(Modifier.width(12.dp))
        Text(
            text = value,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            textAlign = TextAlign.End,
            style = if (tabular) C3TabularNumberStyle else MaterialTheme.typography.bodyMedium
        )
    }
}

@Composable
private fun ActionRow(icon: ImageVector, label: String, onClick: () -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 13.dp, vertical = 10.dp)
    ) {
        Surface(
            modifier = Modifier.size(34.dp),
            shape = RoundedCornerShape(9.dp),
            color = BgApp,
            border = BorderStroke(1.dp, BorderColor)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(imageVector = icon, contentDescription = null, tint = TextPrimary, modifier = Modifier.size(17.dp))
            }
        }
        Spacer(modifier = Modifier.width(11.dp))
        Text(
            text = label,
            fontSize = 13.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            modifier = Modifier.weight(1f)
        )
        Icon(imageVector = Icons.Filled.ChevronRight, contentDescription = null, tint = TextMuted, modifier = Modifier.size(18.dp))
    }
}
