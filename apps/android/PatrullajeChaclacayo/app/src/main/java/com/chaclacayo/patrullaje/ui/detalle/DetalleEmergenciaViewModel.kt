package com.chaclacayo.patrullaje.ui.detalle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.c3.core.map.PolylineDecoder
import com.chaclacayo.c3.core.model.EstadoEmergencia
import com.chaclacayo.patrullaje.data.model.Emergencia
import com.chaclacayo.patrullaje.data.repository.PatrullajeRepository
import com.google.android.gms.maps.model.LatLng
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.launch
import javax.inject.Inject

data class DetalleEmergenciaUiState(
    val loading: Boolean = true,
    val emergencia: Emergencia? = null,
    val myLat: Double? = null,
    val myLon: Double? = null,
    val positionTime: Long = 0L,
    val heading: Float? = null,
    val destinoLat: Double? = null,
    val destinoLon: Double? = null,
    val routePoints: List<LatLng> = emptyList(),
    val routeAvailable: Boolean = false,
    val etaMinutos: Int? = null,
    val confirmandoLlegada: Boolean = false,
    val llegadaConfirmada: Boolean = false,
    val mensajeLlegada: String? = null
)

@OptIn(ExperimentalCoroutinesApi::class)
@HiltViewModel
class DetalleEmergenciaViewModel @Inject constructor(
    private val repository: PatrullajeRepository
) : ViewModel() {

    private val emergenciaIdFlow = MutableStateFlow<String?>(null)
    private val _uiState = MutableStateFlow(DetalleEmergenciaUiState())
    val uiState: StateFlow<DetalleEmergenciaUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            emergenciaIdFlow
                .flatMapLatest { id ->
                    if (id.isNullOrBlank()) {
                        flowOf(DetalleEmergenciaUiState(loading = false))
                    } else {
                        val uid = repository.currentUid()
                        val emergencyFlow = repository.observeEmergencia(id)
                        val positionFlow = if (uid != null) {
                            repository.observeMyPosition(uid)
                        } else {
                            flowOf(null)
                        }
                        val routeFlow = repository.observeDespachoRoute(id)

                        combine(emergencyFlow, positionFlow, routeFlow) { emergencia, pos, route ->
                            val terminal = EstadoEmergencia.isTerminal(emergencia?.estado)
                            val prev = _uiState.value
                            val usePos = pos != null && pos.timestampMs >= prev.positionTime
                            val decodedPoints = if (!terminal && route.encodedPolyline.isNotBlank()) {
                                PolylineDecoder.decode(route.encodedPolyline)
                            } else {
                                emptyList()
                            }

                            prev.copy(
                                loading = false,
                                emergencia = emergencia,
                                myLat = if (usePos) pos?.lat else prev.myLat,
                                myLon = if (usePos) pos?.lng else prev.myLon,
                                positionTime = if (usePos && pos != null) pos.timestampMs else prev.positionTime,
                                heading = if (usePos) pos?.heading else prev.heading,
                                destinoLat = if (!terminal) route.destinoLat else null,
                                destinoLon = if (!terminal) route.destinoLon else null,
                                routePoints = decodedPoints,
                                routeAvailable = !terminal && route.rutaDisponible,
                                etaMinutos = if (!terminal) route.etaMinutos else null
                            )
                        }
                    }
                }
                .collect { next ->
                    _uiState.value = next
                }
        }
    }

    fun bind(emergenciaId: String) {
        if (emergenciaIdFlow.value != emergenciaId) {
            _uiState.value = DetalleEmergenciaUiState(loading = true)
            emergenciaIdFlow.value = emergenciaId
        }
    }

    fun confirmarLlegada(emergenciaId: String) {
        val current = _uiState.value
        if (current.confirmandoLlegada) return
        _uiState.value = current.copy(confirmandoLlegada = true, mensajeLlegada = null)

        viewModelScope.launch {
            try {
                repository.confirmarLlegada(emergenciaId)
                _uiState.value = _uiState.value.copy(
                    confirmandoLlegada = false,
                    llegadaConfirmada = true
                )
            } catch (_: TimeoutCancellationException) {
                _uiState.value = _uiState.value.copy(
                    confirmandoLlegada = false,
                    mensajeLlegada = "No recibimos confirmación a tiempo. Comprueba la conexión y reintenta; no se duplicará la llegada."
                )
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                _uiState.value = _uiState.value.copy(
                    confirmandoLlegada = false,
                    mensajeLlegada = "No se recibió la confirmación. Verifica la conexión y reintenta. Si persiste, comunícate con la central."
                )
            }
        }
    }
}
