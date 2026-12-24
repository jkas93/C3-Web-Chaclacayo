package com.chaclacayo.vecino.ui.perfil.options

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.NotificationsActive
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotificacionesScreen(
    onBack: () -> Unit,
    viewModel: NotificacionesViewModel = hiltViewModel()
) {
    val boletines by viewModel.boletines.collectAsState()
    val reportes by viewModel.reportes.collectAsState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Notificaciones", fontWeight = FontWeight.Bold) },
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
                .padding(24.dp)
        ) {
            Text(
                text = "Personaliza qué alertas deseas recibir en tu dispositivo.",
                color = Color.Gray,
                fontSize = 14.sp,
                modifier = Modifier.padding(bottom = 24.dp)
            )

            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                shape = RoundedCornerShape(16.dp),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    // Emergencias (Siempre activo)
                    NotificationToggleRow(
                        icon = Icons.Filled.NotificationsActive,
                        title = "Alertas de Emergencia",
                        description = "Sismos, desastres o peligros inminentes.",
                        isChecked = true,
                        onCheckedChange = null // null means disabled/always on
                    )
                    
                    HorizontalDivider(color = Color(0xFFF1F5F9))
                    
                    // Boletines
                    NotificationToggleRow(
                        icon = Icons.Filled.Campaign,
                        title = "Boletines de Seguridad",
                        description = "Noticias y consejos preventivos de la comunidad.",
                        isChecked = boletines,
                        onCheckedChange = { viewModel.toggleBoletines(it) }
                    )

                    HorizontalDivider(color = Color(0xFFF1F5F9))
                    
                    // Reportes
                    NotificationToggleRow(
                        icon = Icons.Filled.LocalHospital,
                        title = "Estado de Mis Reportes",
                        description = "Avisos cuando una unidad (Serenazgo/Ambulancia) está en camino.",
                        isChecked = reportes,
                        onCheckedChange = { viewModel.toggleReportes(it) }
                    )
                }
            }
        }
    }
}

@Composable
fun NotificationToggleRow(
    icon: ImageVector,
    title: String,
    description: String,
    isChecked: Boolean,
    onCheckedChange: ((Boolean) -> Unit)?
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(Color(0xFFE0E7FF)),
            contentAlignment = Alignment.Center
        ) {
            Icon(imageVector = icon, contentDescription = null, tint = Color(0xFF3730A3), modifier = Modifier.size(24.dp))
        }
        
        Spacer(modifier = Modifier.width(16.dp))
        
        Column(modifier = Modifier.weight(1f)) {
            Text(text = title, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF1E293B))
            Text(text = description, fontSize = 12.sp, color = Color.Gray, lineHeight = 16.sp)
        }
        
        Spacer(modifier = Modifier.width(16.dp))
        
        Switch(
            checked = isChecked,
            onCheckedChange = onCheckedChange,
            enabled = onCheckedChange != null,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = Color(0xFF0F3A7A)
            )
        )
    }
}
