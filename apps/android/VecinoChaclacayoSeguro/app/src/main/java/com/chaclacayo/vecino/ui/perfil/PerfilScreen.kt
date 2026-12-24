package com.chaclacayo.vecino.ui.perfil

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.data.model.Usuario
import com.chaclacayo.vecino.ui.theme.AlertRed
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import android.graphics.ImageDecoder
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import android.graphics.Bitmap

@OptIn(ExperimentalMaterial3Api::class)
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

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Mi Perfil", fontWeight = FontWeight.Bold) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.White,
                    titleContentColor = Color(0xFF1E293B)
                )
            )
        },
        containerColor = Color(0xFFF8FAFC) // Fondo gris/celeste muy claro
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            when (val state = uiState) {
                is PerfilUiState.Loading -> {
                    CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
                }
                is PerfilUiState.Error -> {
                    Column(
                        modifier = Modifier.align(Alignment.Center),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(text = state.message, color = AlertRed)
                        Spacer(modifier = Modifier.height(16.dp))
                        Button(onClick = { viewModel.loadUserProfile() }) {
                            Text("Reintentar")
                        }
                        Spacer(modifier = Modifier.height(32.dp))
                        Button(onClick = onLogout) {
                            Text("Cerrar Sesión")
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
                        onLogout = onLogout,
                        onNavigateToPassword = onNavigateToPassword,
                        onNavigateToNotifications = onNavigateToNotifications,
                        onNavigateToPrivacy = onNavigateToPrivacy,
                        onNavigateToSupport = onNavigateToSupport,
                        onChangePhotoClick = { photoPickerLauncher.launch("image/*") }
                    )
                }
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
    onChangePhotoClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // --- HEADER: Avatar e Información Principal ---
        ProfileHeaderSection(usuario, isUploadingPhoto, onChangePhotoClick)
        
        Spacer(modifier = Modifier.height(32.dp))
        
        // --- SECCIÓN 1: Información Personal ---
        SectionTitle("Información Personal")
        Card(
            colors = CardDefaults.cardColors(containerColor = Color.White),
            shape = RoundedCornerShape(16.dp),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                InfoRow(icon = Icons.Filled.LocationOn, label = "Dirección", value = usuario.direccion.ifEmpty { "No registrada" })
                HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = Color(0xFFF1F5F9))
                InfoRow(icon = Icons.Filled.Email, label = "Correo Electrónico", value = usuario.correo.ifEmpty { "No registrado" })
                HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = Color(0xFFF1F5F9))
                InfoRow(icon = Icons.Filled.CalendarToday, label = "Fecha de Nacimiento", value = usuario.fechaNacimiento.ifEmpty { "No registrada" })
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        // --- SECCIÓN 2: Contacto de Emergencia ---
        SectionTitle("Contacto de Emergencia")
        Card(
            colors = CardDefaults.cardColors(containerColor = Color.White),
            shape = RoundedCornerShape(16.dp),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                InfoRow(icon = Icons.Filled.Person, label = "Nombre", value = usuario.contactoEmergenciaNombre.ifEmpty { "No registrado" })
                HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = Color(0xFFF1F5F9))
                InfoRow(icon = Icons.Filled.Phone, label = "Teléfono", value = usuario.contactoEmergenciaTelefono.ifEmpty { "No registrado" })
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        // --- SECCIÓN 3: Configuración y Cuenta ---
        SectionTitle("Configuración y Cuenta")
        Card(
            colors = CardDefaults.cardColors(containerColor = Color.White),
            shape = RoundedCornerShape(16.dp),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                ActionRow(icon = Icons.Filled.Lock, label = "Cambiar Contraseña", onClick = onNavigateToPassword)
                HorizontalDivider(color = Color(0xFFF1F5F9))
                ActionRow(icon = Icons.Filled.Notifications, label = "Notificaciones", onClick = onNavigateToNotifications)
                HorizontalDivider(color = Color(0xFFF1F5F9))
                ActionRow(icon = Icons.Filled.PrivacyTip, label = "Políticas de Privacidad", onClick = onNavigateToPrivacy)
                HorizontalDivider(color = Color(0xFFF1F5F9))
                ActionRow(icon = Icons.AutoMirrored.Filled.HelpOutline, label = "Ayuda y Soporte Técnico", onClick = onNavigateToSupport)
            }
        }

        Spacer(modifier = Modifier.height(32.dp))

        // --- BOTÓN CERRAR SESIÓN ---
        OutlinedButton(
            onClick = onLogout,
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.outlinedButtonColors(
                contentColor = AlertRed,
                containerColor = Color.White
            ),
            border = BorderStroke(1.5.dp, AlertRed)
        ) {
            Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = "Cerrar Sesión", modifier = Modifier.size(24.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("CERRAR SESIÓN", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
        }
        
        Spacer(modifier = Modifier.height(32.dp))
    }
}

@Composable
fun ProfileHeaderSection(usuario: Usuario, isUploadingPhoto: Boolean, onChangePhotoClick: () -> Unit) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(contentAlignment = Alignment.BottomEnd) {
            // Avatar Placeholder
            Box(
                modifier = Modifier
                    .size(100.dp)
                    .clip(CircleShape)
                    .background(Color(0xFFE2E8F0))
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
                    Icon(
                        imageVector = Icons.Filled.Person,
                        contentDescription = "Avatar",
                        modifier = Modifier.size(60.dp),
                        tint = Color(0xFF94A3B8)
                    )
                }
                
                if (isUploadingPhoto) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.4f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                    }
                }
            }
            // Botón Editar
            if (!isUploadingPhoto) {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .offset(x = 4.dp, y = 4.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF0F3A7A)) // Primary blue
                        .clickable(onClick = onChangePhotoClick),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.Edit,
                        contentDescription = "Editar",
                        modifier = Modifier.size(16.dp),
                        tint = Color.White
                    )
                }
            }
        }
        
        Spacer(modifier = Modifier.height(16.dp))
        
        Text(
            text = usuario.nombre.ifEmpty { "Vecino" },
            fontSize = 24.sp,
            fontWeight = FontWeight.ExtraBold,
            color = Color(0xFF1E293B)
        )
        
        Spacer(modifier = Modifier.height(4.dp))
        
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            Icon(Icons.Filled.CreditCard, contentDescription = "DNI", modifier = Modifier.size(16.dp), tint = Color.Gray)
            Spacer(modifier = Modifier.width(4.dp))
            Text("DNI: ${usuario.dni}", color = Color.Gray, fontSize = 14.sp)
            
            Spacer(modifier = Modifier.width(16.dp))
            
            Icon(Icons.Filled.Phone, contentDescription = "Teléfono", modifier = Modifier.size(16.dp), tint = Color.Gray)
            Spacer(modifier = Modifier.width(4.dp))
            Text(usuario.telefono, color = Color.Gray, fontSize = 14.sp)
        }
    }
}

@Composable
fun SectionTitle(title: String) {
    Text(
        text = title,
        fontSize = 15.sp,
        fontWeight = FontWeight.Bold,
        color = Color(0xFF64748B),
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = 8.dp)
    )
}

@Composable
fun InfoRow(icon: ImageVector, label: String, value: String) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(Color(0xFFF1F5F9)),
            contentAlignment = Alignment.Center
        ) {
            Icon(imageVector = icon, contentDescription = label, tint = Color(0xFF0F3A7A), modifier = Modifier.size(20.dp))
        }
        Spacer(modifier = Modifier.width(16.dp))
        Column {
            Text(text = label, fontSize = 12.sp, color = Color.Gray)
            Text(text = value, fontSize = 15.sp, fontWeight = FontWeight.Medium, color = Color(0xFF1E293B))
        }
    }
}

@Composable
fun ActionRow(icon: ImageVector, label: String, onClick: () -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 16.dp)
    ) {
        Icon(imageVector = icon, contentDescription = label, tint = Color(0xFF64748B), modifier = Modifier.size(24.dp))
        Spacer(modifier = Modifier.width(16.dp))
        Text(
            text = label,
            fontSize = 16.sp,
            fontWeight = FontWeight.Medium,
            color = Color(0xFF1E293B),
            modifier = Modifier.weight(1f)
        )
        Icon(imageVector = Icons.Filled.ChevronRight, contentDescription = null, tint = Color(0xFFCBD5E1))
    }
}
