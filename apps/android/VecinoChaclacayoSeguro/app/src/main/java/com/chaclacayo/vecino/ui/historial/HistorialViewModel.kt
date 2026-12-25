package com.chaclacayo.vecino.ui.historial

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.model.Emergencia
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.data.repository.EmergenciaRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class HistorialViewModel @Inject constructor(
    private val repository: EmergenciaRepository,
    private val authService: AuthService
) : ViewModel() {

    private val remoteVisibles = MutableStateFlow<List<Emergencia>>(emptyList())

    val emergencias: StateFlow<List<Emergencia>> = combine(
        repository.getLocalEmergencias(),
        remoteVisibles
    ) { locales, remotos ->
        (remotos + locales.filter { !it.esCoaccion && it.estado != "COACCION" })
            .distinctBy { it.id }
            .sortedByDescending { it.timestampMs }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    init {
        viewModelScope.launch {
            try {
                authService.getCurrentUserUid()?.let { uid ->
                    remoteVisibles.value = repository.getHistorialVisiblesRemoto(uid)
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
