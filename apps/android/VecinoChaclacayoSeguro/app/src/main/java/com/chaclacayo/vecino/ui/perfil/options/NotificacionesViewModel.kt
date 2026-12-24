package com.chaclacayo.vecino.ui.perfil.options

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.remote.AuthService
import com.google.firebase.firestore.FirebaseFirestore
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import javax.inject.Inject

@HiltViewModel
class NotificacionesViewModel @Inject constructor(
    @ApplicationContext context: Context,
    private val authService: AuthService,
    private val firestore: FirebaseFirestore
) : ViewModel() {

    private val prefs = context.getSharedPreferences("vecino_notifications", Context.MODE_PRIVATE)

    private val _boletines = MutableStateFlow(prefs.getBoolean("pref_boletines", true))
    val boletines: StateFlow<Boolean> = _boletines

    private val _reportes = MutableStateFlow(prefs.getBoolean("pref_reportes", true))
    val reportes: StateFlow<Boolean> = _reportes

    fun toggleBoletines(enabled: Boolean) {
        prefs.edit().putBoolean("pref_boletines", enabled).apply()
        _boletines.value = enabled
        syncPreferences()
    }

    fun toggleReportes(enabled: Boolean) {
        prefs.edit().putBoolean("pref_reportes", enabled).apply()
        _reportes.value = enabled
        syncPreferences()
    }

    private fun syncPreferences() {
        val dni = authService.getLoggedDni() ?: return
        viewModelScope.launch {
            try {
                firestore.collection("usuarios").document(dni)
                    .update(
                        "preferenciasNotificaciones",
                        mapOf(
                            "boletines" to _boletines.value,
                            "reportes" to _reportes.value
                        )
                    )
                    .await()
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                // La preferencia local permanece guardada
            }
        }
    }
}
