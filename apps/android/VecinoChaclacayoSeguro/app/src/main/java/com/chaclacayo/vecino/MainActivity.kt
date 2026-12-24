package com.chaclacayo.vecino

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.lifecycle.lifecycleScope
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.domain.usecase.SincronizarPendientesUseCase
import com.chaclacayo.vecino.ui.navigation.AppNavigation
import com.chaclacayo.vecino.ui.theme.VecinoChaclacayoSeguroTheme
import com.chaclacayo.vecino.util.ConnectivityObserver
import com.chaclacayo.vecino.util.ConnectivityStatus
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.launch
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject
    lateinit var authService: AuthService

    @Inject
    lateinit var sincronizarPendientesUseCase: SincronizarPendientesUseCase

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        // F6: Disparar sincronización inmediata al recuperar conectividad
        val connectivityObserver = ConnectivityObserver(this)
        connectivityObserver.observe().onEach { status ->
            if (status == ConnectivityStatus.AVAILABLE) {
                lifecycleScope.launch {
                    sincronizarPendientesUseCase.execute()
                }
            }
        }.launchIn(lifecycleScope)

        setContent {
            VecinoChaclacayoSeguroTheme {
                AppNavigation(authService)
            }
        }
    }
}
