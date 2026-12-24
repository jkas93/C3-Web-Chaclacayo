package com.chaclacayo.vecino.ui.historial

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.data.repository.EmergenciaRepository
import com.chaclacayo.vecino.data.remote.AuthService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.*
import javax.inject.Inject

@HiltViewModel
class HistorialViewModel @Inject constructor(
    private val repository: EmergenciaRepository,
    private val authService: AuthService
) : ViewModel() {
    val emergencias: StateFlow<List<Emergencia>> = repository.getLocalEmergencias()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )
        
    init {
        viewModelScope.launch {
            authService.getCurrentUserUid()?.let { uid ->
                repository.syncHistorialFromRemote(uid)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistorialScreen(
    viewModel: HistorialViewModel = hiltViewModel()
) {
    val emergencias by viewModel.emergencias.collectAsState()
    
    var searchQuery by remember { mutableStateOf("") }
    var selectedEmergencia by remember { mutableStateOf<Emergencia?>(null) }
    
    val sheetState = rememberModalBottomSheetState()
    var showBottomSheet by remember { mutableStateOf(false) }

    val filteredEmergencias = remember(searchQuery, emergencias) {
        if (searchQuery.isBlank()) {
            emergencias
        } else {
            emergencias.filter {
                it.tipo.contains(searchQuery, ignoreCase = true) ||
                it.estado.contains(searchQuery, ignoreCase = true)
            }
        }
    }

    if (showBottomSheet && selectedEmergencia != null) {
        ModalBottomSheet(
            onDismissRequest = {
                showBottomSheet = false
                selectedEmergencia = null
            },
            sheetState = sheetState,
            containerColor = Color.White
        ) {
            BottomSheetContent(emergencia = selectedEmergencia!!)
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Historial de Emergencias", fontWeight = FontWeight.Bold) },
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
        ) {
            // Buscador moderno
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Buscar emergencias...", color = Color.Gray) },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = "Buscar", tint = Color.Gray) },
                singleLine = true,
                shape = RoundedCornerShape(24.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = Color.White,
                    focusedContainerColor = Color.White,
                    unfocusedBorderColor = Color(0xFFE2E8F0),
                    focusedBorderColor = Color(0xFF0F3A7A),
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            )

            if (filteredEmergencias.isEmpty()) {
                EmptyStateView(isSearch = searchQuery.isNotBlank())
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(filteredEmergencias) { emergencia ->
                        EmergenciaCard(
                            emergencia = emergencia,
                            onClick = { 
                                selectedEmergencia = emergencia
                                showBottomSheet = true
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun EmptyStateView(isSearch: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(
            imageVector = if (isSearch) Icons.Filled.SearchOff else Icons.Filled.HistoryToggleOff,
            contentDescription = null,
            tint = Color(0xFFCBD5E1),
            modifier = Modifier.size(80.dp)
        )
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = if (isSearch) "No encontramos resultados" else "Aún no tienes emergencias",
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp,
            color = Color(0xFF475569)
        )
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = if (isSearch) "Intenta buscar con otras palabras." else "Aquí aparecerá el historial de todas tus alertas generadas.",
            color = Color.Gray,
            fontSize = 14.sp,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
fun EmergenciaCard(emergencia: Emergencia, onClick: () -> Unit) {
    val theme = getEmergenciaTheme(emergencia.tipo)
    val statusTheme = getStatusTheme(emergencia.estado)

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        colors = CardDefaults.cardColors(containerColor = Color.White),
        shape = RoundedCornerShape(16.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp), // Estilo flat
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF1F5F9))
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Icono
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(theme.bgColor),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = theme.icon,
                    contentDescription = null,
                    tint = theme.iconColor,
                    modifier = Modifier.size(24.dp)
                )
            }

            Spacer(modifier = Modifier.width(16.dp))

            // Textos
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = emergencia.tipo,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    color = Color(0xFF1E293B)
                )
                
                val sdf = SimpleDateFormat("dd MMM yyyy, HH:mm", Locale.getDefault())
                Text(
                    text = sdf.format(Date(emergencia.timestampMs)),
                    color = Color.Gray,
                    fontSize = 13.sp,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }

            // Píldora de estado
            Surface(
                color = statusTheme.bgColor,
                shape = RoundedCornerShape(16.dp)
            ) {
                Text(
                    text = emergencia.estado.replace("_", " "),
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    color = statusTheme.textColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

@Composable
fun BottomSheetContent(emergencia: Emergencia) {
    val theme = getEmergenciaTheme(emergencia.tipo)
    val statusTheme = getStatusTheme(emergencia.estado)
    val sdf = SimpleDateFormat("dd de MMMM yyyy, HH:mm:ss", Locale.getDefault())

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 24.dp, end = 24.dp, bottom = 48.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Icono gigante
        Box(
            modifier = Modifier
                .size(64.dp)
                .clip(CircleShape)
                .background(theme.bgColor),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = theme.icon,
                contentDescription = null,
                tint = theme.iconColor,
                modifier = Modifier.size(32.dp)
            )
        }
        
        Spacer(modifier = Modifier.height(16.dp))
        
        Text(
            text = "Alerta de ${emergencia.tipo}",
            fontWeight = FontWeight.ExtraBold,
            fontSize = 22.sp,
            color = Color(0xFF1E293B)
        )
        
        Spacer(modifier = Modifier.height(8.dp))
        
        Surface(
            color = statusTheme.bgColor,
            shape = RoundedCornerShape(16.dp)
        ) {
            Text(
                text = "Estado: ${emergencia.estado.replace("_", " ")}",
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                color = statusTheme.textColor,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold
            )
        }
        
        Spacer(modifier = Modifier.height(32.dp))
        
        // Detalles en lista
        Column(
            modifier = Modifier.fillMaxWidth()
        ) {
            DetailRow(icon = Icons.Filled.CalendarToday, title = "Fecha y Hora", value = sdf.format(Date(emergencia.timestampMs)))
            
            HorizontalDivider(color = Color(0xFFF1F5F9), modifier = Modifier.padding(vertical = 12.dp))
            
            if (emergencia.patrullaAsignadaId != null) {
                DetailRow(
                    icon = Icons.Filled.DirectionsCar, 
                    title = "Unidad Asignada", 
                    value = emergencia.patrullaAsignadaId,
                    valueColor = Color(0xFF0F3A7A)
                )
            } else {
                DetailRow(icon = Icons.Filled.DirectionsCar, title = "Unidad Asignada", value = "Buscando unidad cercana...")
            }
            
            HorizontalDivider(color = Color(0xFFF1F5F9), modifier = Modifier.padding(vertical = 12.dp))
            
            DetailRow(icon = Icons.Filled.LocationOn, title = "Ubicación GPS", value = "Enviada automáticamente a la central")
        }
    }
}

@Composable
fun DetailRow(icon: ImageVector, title: String, value: String, valueColor: Color = Color(0xFF475569)) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(imageVector = icon, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(24.dp))
        Spacer(modifier = Modifier.width(16.dp))
        Column {
            Text(text = title, fontSize = 12.sp, color = Color.Gray)
            Text(text = value, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = valueColor)
        }
    }
}

// Helpers para temas de UI
data class EmergenciaTheme(val icon: ImageVector, val bgColor: Color, val iconColor: Color)
data class StatusTheme(val bgColor: Color, val textColor: Color)

fun getEmergenciaTheme(tipo: String): EmergenciaTheme {
    return when (tipo.uppercase()) {
        "BOMBEROS", "INCENDIO" -> EmergenciaTheme(Icons.Filled.LocalFireDepartment, Color(0xFFFEE2E2), Color(0xFFDC2626))
        "AMBULANCIA", "MEDICA" -> EmergenciaTheme(Icons.Filled.LocalHospital, Color(0xFFDCFCE7), Color(0xFF16A34A))
        "POLICIA", "SERENAZGO" -> EmergenciaTheme(Icons.Filled.LocalPolice, Color(0xFFDBEAFE), Color(0xFF2563EB))
        else -> EmergenciaTheme(Icons.Filled.Warning, Color(0xFFFEF3C7), Color(0xFFD97706))
    }
}

fun getStatusTheme(estado: String): StatusTheme {
    return when (estado.uppercase()) {
        "PENDIENTE" -> StatusTheme(Color(0xFFFEE2E2), Color(0xFFDC2626)) // Rojo suave
        "DESPACHADA" -> StatusTheme(Color(0xFFFEF3C7), Color(0xFFD97706)) // Naranja/Ambar
        "EN_SITIO" -> StatusTheme(Color(0xFFDBEAFE), Color(0xFF2563EB)) // Azul
        "RESUELTA" -> StatusTheme(Color(0xFFDCFCE7), Color(0xFF16A34A)) // Verde
        else -> StatusTheme(Color(0xFFF1F5F9), Color(0xFF475569)) // Gris
    }
}
