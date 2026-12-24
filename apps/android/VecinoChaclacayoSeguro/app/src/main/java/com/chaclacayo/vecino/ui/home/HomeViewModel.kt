package com.chaclacayo.vecino.ui.home

import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.runtime.mutableStateOf
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.location.LocationHelper
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.data.model.EstadoEmergencia
import com.chaclacayo.vecino.data.model.TipoEmergencia
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.data.repository.EmergenciaRepository
import androidx.core.content.ContextCompat
import com.chaclacayo.vecino.service.AudioRecorderService
import com.chaclacayo.vecino.service.LocationTrackingService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.util.UUID
import javax.inject.Inject

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val authService: AuthService,
    private val repository: EmergenciaRepository
) : ViewModel() {
    
    var isSending = mutableStateOf(false)
    
    private val _navegarEmergenciaId = MutableStateFlow<String?>(null)
    val navegarEmergenciaId: StateFlow<String?> = _navegarEmergenciaId

    // #18 FIX: Retry counter for failed SOS
    private var retryCount = 0
    private val MAX_RETRIES = 3

    fun sendSos(context: Context, tipoEmergencia: TipoEmergencia) {
        if (isSending.value) return
        isSending.value = true
        retryCount = 0
        
        viewModelScope.launch {
            // Una alerta que ya quedó en Room debe sincronizarse antes de
            // aceptar otra confirmación. Esto cubre el segundo toque que puede
            // ocurrir después de agotar los reintentos sin conexión.
            if (repository.hasPendingOutbox()) {
                Toast.makeText(
                    context,
                    "Ya existe una alerta pendiente. Se enviará al recuperar conexión.",
                    Toast.LENGTH_LONG
                ).show()
                isSending.value = false
                return@launch
            }

            // P3: Obtener perfil del vecino para incluir DNI y nombre (y asegurar sesión anónima)
            val perfil = authService.getUserProfile()
            
            // Si después de asegurar la sesión seguimos sin UID, cancelamos
            val uid = authService.getCurrentUserUid()
            if (uid == null) {
                isSending.value = false
                return@launch
            }
            val locationHelper = LocationHelper(context)
            val location = locationHelper.getCurrentLocation()
            
            // F3/B3 FIX: Show feedback when location is null, but continue
            if (location == null) {
                Toast.makeText(
                    context,
                    "Alerta enviada sin ubicación GPS precisa.",
                    Toast.LENGTH_LONG
                ).show()
            }

            val vecinoDni = perfil?.dni ?: authService.getLoggedDni() ?: ""
            val vecinoNombre = perfil?.nombre ?: ""

            val id = UUID.randomUUID().toString()
            val emergencia = Emergencia(
                id = id,
                vecinoId = uid,
                vecinoDni = vecinoDni,
                vecinoNombre = vecinoNombre,
                latitud = location?.first ?: 0.0,
                longitud = location?.second ?: 0.0,
                ubicacionDisponible = location != null,
                estado = EstadoEmergencia.PENDIENTE.name,
                tipo = tipoEmergencia.name,         // POLICIA | SALUD | BOMBEROS
                audioUrl = null,
                patrullaAsignadaId = null,
                timestampMs = authService.getPeruTimestamp()
            )

            
            // #18 FIX: Retry mechanism for failed SOS
            var exito = false
            while (!exito && retryCount < MAX_RETRIES) {
                exito = repository.createEmergencia(emergencia)
                if (!exito) {
                    retryCount++
                    if (retryCount < MAX_RETRIES) {
                        kotlinx.coroutines.delay(1000L * retryCount) // Exponential backoff
                    }
                }
            }

            // Iniciar captura de evidencia local inmediatamente incluso si no hay conexión
            iniciarServiciosEmergencia(context, id)

            if (exito) {
                _navegarEmergenciaId.value = id
            } else {
                Toast.makeText(
                    context,
                    "Error enviando SOS. La emergencia y evidencia se guardaron localmente para sincronizar al recuperar conexión.",
                    Toast.LENGTH_LONG
                ).show()
            }
            isSending.value = false
        }
    }

    private fun iniciarServiciosEmergencia(context: Context, emergenciaId: String) {
        val audioIntent = Intent(context, AudioRecorderService::class.java).apply {
            putExtra("EMERGENCIA_ID", emergenciaId)
        }
        ContextCompat.startForegroundService(context, audioIntent)

        val trackingIntent = Intent(context, LocationTrackingService::class.java).apply {
            putExtra("EMERGENCIA_ID", emergenciaId)
        }
        ContextCompat.startForegroundService(context, trackingIntent)
    }

    fun clearNavigation() {
        _navegarEmergenciaId.value = null
    }

    fun logout() {
        authService.logout()
    }
}
