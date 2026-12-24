package com.chaclacayo.vecino.ui.perfil.options

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.remote.AuthService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class CambiarContrasenaViewModel @Inject constructor(
    private val authService: AuthService
) : ViewModel() {

    private val _uiState = MutableStateFlow<CambiarPinState>(CambiarPinState.Idle)
    val uiState: StateFlow<CambiarPinState> = _uiState

    fun updatePin(currentPin: String, newPin: String) {
        if (currentPin.length != 4 || newPin.length != 4) {
            _uiState.value = CambiarPinState.Error("Los PINs deben tener 4 dígitos")
            return
        }

        _uiState.value = CambiarPinState.Loading
        viewModelScope.launch {
            val result = authService.updateNormalPin(currentPin, newPin)
            if (result.isSuccess) {
                _uiState.value = CambiarPinState.Success
            } else {
                _uiState.value = CambiarPinState.Error(result.exceptionOrNull()?.message ?: "Error desconocido")
            }
        }
    }
    
    fun resetState() {
        _uiState.value = CambiarPinState.Idle
    }
}

sealed class CambiarPinState {
    object Idle : CambiarPinState()
    object Loading : CambiarPinState()
    object Success : CambiarPinState()
    data class Error(val message: String) : CambiarPinState()
}
