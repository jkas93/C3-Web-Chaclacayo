package com.chaclacayo.vecino.ui.historial

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.data.repository.EmergenciaRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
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
            try {
                authService.getCurrentUserUid()?.let { uid ->
                    repository.syncHistorialFromRemote(uid)
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                // Historial local disponible como respaldo sin conexión
            }
        }
    }
}
