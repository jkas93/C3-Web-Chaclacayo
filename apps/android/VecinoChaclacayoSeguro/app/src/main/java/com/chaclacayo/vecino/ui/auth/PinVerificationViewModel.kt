package com.chaclacayo.vecino.ui.auth

import android.content.Context
import android.content.Intent
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.core.content.ContextCompat
import com.chaclacayo.vecino.data.location.LocationHelper
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.data.model.EstadoEmergencia
import com.chaclacayo.vecino.data.model.TipoEmergencia
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.data.remote.PinResult
import com.chaclacayo.vecino.data.repository.EmergenciaRepository
import com.chaclacayo.vecino.service.AudioRecorderService
import com.chaclacayo.vecino.service.LocationTrackingService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.util.UUID
import javax.inject.Inject

@HiltViewModel
class PinVerificationViewModel @Inject constructor(
    private val authService: AuthService,
    private val repository: EmergenciaRepository
) : ViewModel() {

    private val _pinState = MutableStateFlow<PinState>(PinState.Idle)
    val pinState: StateFlow<PinState> = _pinState

    // M2: Verificación de PIN usando hash comparativo
    fun verifyPin(pin: String, context: Context) {
        if (_pinState.value == PinState.Loading) return
        _pinState.value = PinState.Loading
        viewModelScope.launch {
            val result = authService.verifyPin(pin)

            when (result) {
                PinResult.NORMAL -> {
                    _pinState.value = PinState.SuccessNormal
                }
                PinResult.COACCION -> {
                    // Alerta de coacción con ubicación real
                    val locationHelper = LocationHelper(context)
                    val location = locationHelper.getCurrentLocation()
                    
                    val id = UUID.randomUUID().toString()
                    val uid = authService.getCurrentUserUid() ?: "unknown"

                    // P3: Incluir DNI y nombre del vecino
                    val perfil = authService.getUserProfile()
                    val vecinoDni = perfil?.dni ?: authService.getLoggedDni() ?: ""
                    val vecinoNombre = perfil?.nombre ?: ""

                    val emergencia = Emergencia(
                        id = id,
                        vecinoId = uid,
                        vecinoDni = vecinoDni,
                        vecinoNombre = vecinoNombre,
                        latitud = location?.first ?: 0.0,
                        longitud = location?.second ?: 0.0,
                        ubicacionDisponible = location != null,
                        estado = EstadoEmergencia.COACCION.name,
                        tipo = TipoEmergencia.POLICIA.name,
                        audioUrl = null,
                        patrullaAsignadaId = null,
                        timestampMs = authService.getPeruTimestamp()
                    )
                    
                    val serverEmergenciaId = repository.createEmergencia(emergencia)
                    if (serverEmergenciaId != null) {
                        iniciarServiciosSilenciosos(context, serverEmergenciaId)
                    }
                    _pinState.value = PinState.SuccessCoaccion
                }
                PinResult.ERROR -> {
                    _pinState.value = PinState.Error("PIN Incorrecto")
                }
                PinResult.BLOQUEADO -> {
                    _pinState.value = PinState.Error(
                        "Demasiados intentos. Espera 30 segundos. El PIN de coacción continúa disponible."
                    )
                }
            }
        }
    }

    private fun iniciarServiciosSilenciosos(context: Context, emergenciaId: String) {
        // Android exige indicadores y una notificación para micrófono/ubicación.
        // La interfaz mantiene un texto neutral, sin prometer invisibilidad total.
        val audioIntent = Intent(context, AudioRecorderService::class.java).apply {
            putExtra("EMERGENCIA_ID", emergenciaId)
        }
        ContextCompat.startForegroundService(context, audioIntent)

        val trackingIntent = Intent(context, LocationTrackingService::class.java).apply {
            putExtra("EMERGENCIA_ID", emergenciaId)
        }
        ContextCompat.startForegroundService(context, trackingIntent)
    }

    /** Desbloqueo exclusivo del modo sigilo: solo acepta PIN normal y nunca dispara una nueva emergencia. */
    fun unlockFromStealth(pin: String) {
        if (_pinState.value == PinState.Loading) return
        _pinState.value = PinState.Loading
        viewModelScope.launch {
            when (authService.verifyPin(pin)) {
                PinResult.NORMAL -> _pinState.value = PinState.SuccessNormal
                PinResult.BLOQUEADO -> _pinState.value = PinState.Error(
                    "Demasiados intentos. Espera 30 segundos."
                )
                PinResult.COACCION, PinResult.ERROR -> _pinState.value = PinState.Error("PIN Incorrecto")
            }
        }
    }

    fun resetState() {
        _pinState.value = PinState.Idle
    }
}

sealed class PinState {
    object Idle : PinState()
    object Loading : PinState()
    object SuccessNormal : PinState()
    object SuccessCoaccion : PinState()
    data class Error(val message: String) : PinState()
}
