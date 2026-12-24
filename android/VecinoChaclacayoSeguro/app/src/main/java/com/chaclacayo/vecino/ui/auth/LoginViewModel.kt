package com.chaclacayo.vecino.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.remote.AuthService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.withTimeout

import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject

@HiltViewModel
class LoginViewModel @Inject constructor(
    private val authService: AuthService
) : ViewModel() {

    private val _loginState = MutableStateFlow<LoginState>(LoginState.Idle)
    val loginState: StateFlow<LoginState> = _loginState

    fun login(dni: String, accessKey: String) {
        if (dni.isBlank() || accessKey.isBlank()) {
            _loginState.value = LoginState.Error("Ingrese DNI y clave de acceso")
            return
        }
        if (dni.length < 8) {
            _loginState.value = LoginState.Error("DNI inválido")
            return
        }

        _loginState.value = LoginState.Loading
        viewModelScope.launch {
            val result = try {
                withTimeout(LOGIN_TIMEOUT_MS) {
                    authService.loginWithDniAndAccessKey(dni, accessKey)
                }
            } catch (_: TimeoutCancellationException) {
                authService.logout()
                Result.failure(
                    Exception("La validación está tardando demasiado. Verifique su conexión e intente nuevamente.")
                )
            }
            if (result.isSuccess) {
                _loginState.value = LoginState.Success
            } else {
                val errorMsg = result.exceptionOrNull()?.message ?: "Error al iniciar sesión"
                _loginState.value = LoginState.Error(errorMsg)
            }
        }
    }

    private companion object {
        const val LOGIN_TIMEOUT_MS = 30_000L
    }
}

sealed class LoginState {
    object Idle : LoginState()
    object Loading : LoginState()
    object Success : LoginState()
    data class Error(val message: String) : LoginState()
}
