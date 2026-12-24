package com.chaclacayo.vecino.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.remote.AuthService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class InitialAccessKeyUiState(
    val loading: Boolean = false,
    val error: String? = null,
    val completed: Boolean = false
)

@HiltViewModel
class InitialAccessKeyViewModel @Inject constructor(
    private val authService: AuthService
) : ViewModel() {

    private val _uiState = MutableStateFlow(InitialAccessKeyUiState())
    val uiState: StateFlow<InitialAccessKeyUiState> = _uiState.asStateFlow()

    fun submit(accessKey: String, confirmation: String) {
        when {
            accessKey.length < 8 || accessKey.length > 128 -> {
                _uiState.value = InitialAccessKeyUiState(error = "La clave debe tener entre 8 y 128 caracteres")
            }
            accessKey.any { it.isWhitespace() } -> {
                _uiState.value = InitialAccessKeyUiState(error = "La clave no puede contener espacios")
            }
            accessKey != confirmation -> {
                _uiState.value = InitialAccessKeyUiState(error = "Las claves no coinciden")
            }
            else -> {
                _uiState.value = InitialAccessKeyUiState(loading = true)
                viewModelScope.launch {
                    try {
                        val result = authService.updateInitialAccessKey(accessKey)
                        if (result.isSuccess) {
                            _uiState.value = InitialAccessKeyUiState(completed = true)
                        } else {
                            _uiState.value = InitialAccessKeyUiState(
                                error = result.exceptionOrNull()?.message ?: "No se pudo cambiar la clave"
                            )
                        }
                    } catch (ce: CancellationException) {
                        throw ce
                    } catch (ex: Exception) {
                        _uiState.value = InitialAccessKeyUiState(
                            error = ex.message ?: "No se pudo cambiar la clave"
                        )
                    }
                }
            }
        }
    }
}
