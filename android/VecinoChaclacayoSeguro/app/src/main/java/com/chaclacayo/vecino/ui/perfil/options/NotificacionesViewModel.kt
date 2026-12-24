package com.chaclacayo.vecino.ui.perfil.options

import android.content.Context
import androidx.lifecycle.ViewModel
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import javax.inject.Inject

@HiltViewModel
class NotificacionesViewModel @Inject constructor(
    @ApplicationContext context: Context
) : ViewModel() {

    private val prefs = context.getSharedPreferences("vecino_notifications", Context.MODE_PRIVATE)

    private val _boletines = MutableStateFlow(prefs.getBoolean("pref_boletines", true))
    val boletines: StateFlow<Boolean> = _boletines

    private val _reportes = MutableStateFlow(prefs.getBoolean("pref_reportes", true))
    val reportes: StateFlow<Boolean> = _reportes

    fun toggleBoletines(enabled: Boolean) {
        prefs.edit().putBoolean("pref_boletines", enabled).apply()
        _boletines.value = enabled
    }

    fun toggleReportes(enabled: Boolean) {
        prefs.edit().putBoolean("pref_reportes", enabled).apply()
        _reportes.value = enabled
    }
}
