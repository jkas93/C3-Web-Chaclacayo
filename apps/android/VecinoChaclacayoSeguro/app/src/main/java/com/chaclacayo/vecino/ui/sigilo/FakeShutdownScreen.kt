package com.chaclacayo.vecino.ui.sigilo

import android.app.Activity
import android.os.Build
import android.view.WindowManager
import android.view.WindowInsetsController
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.core.view.WindowCompat
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.ui.auth.PinState
import com.chaclacayo.vecino.ui.auth.PinVerificationViewModel
import com.chaclacayo.vecino.ui.theme.AlertRed
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.TextMuted

// L5: FakeShutdownScreen con salida segura mediante triple-tap + PIN real validado
@Composable
fun FakeShutdownScreen(
    onExitWithPin: (() -> Unit)? = null,
    viewModel: PinVerificationViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val activity = context as? Activity

    // L5: Triple-tap detection state
    var tapCount by remember { mutableIntStateOf(0) }
    var lastTapTime by remember { mutableLongStateOf(0L) }
    var showPinDialog by remember { mutableStateOf(false) }

    DisposableEffect(Unit) {
        if (activity != null) {
            val window = activity.window
            WindowCompat.setDecorFitsSystemWindows(window, false)
            @Suppress("DEPRECATION")
            window.statusBarColor = Color.Black.toArgb()
            @Suppress("DEPRECATION")
            window.navigationBarColor = Color.Black.toArgb()
            val layoutParams = window.attributes
            layoutParams.screenBrightness = 0.01f
            window.attributes = layoutParams

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                // API 30+: Usar WindowInsetsController
                val insetsController = window.insetsController
                insetsController?.hide(android.view.WindowInsets.Type.systemBars())
                insetsController?.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            } else {
                // Pre-API 30: Fallback a flags legacy
                @Suppress("DEPRECATION")
                window.decorView.systemUiVisibility = (
                    android.view.View.SYSTEM_UI_FLAG_FULLSCREEN
                    or android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                )
            }
        }

        onDispose {
            if (activity != null) {
                val window = activity.window
                val layoutParams = window.attributes
                layoutParams.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                window.attributes = layoutParams

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    val insetsController = window.insetsController
                    insetsController?.show(android.view.WindowInsets.Type.systemBars())
                } else {
                    @Suppress("DEPRECATION")
                    window.decorView.systemUiVisibility = android.view.View.SYSTEM_UI_FLAG_VISIBLE
                }
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
    ) {
        // Zona oculta discreta: 5 toques en esquina inferior derecha dentro de 1.5 s
        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .size(72.dp)
                .clickable(
                    indication = null,
                    interactionSource = remember { MutableInteractionSource() }
                ) {
                    val now = System.currentTimeMillis()
                    if (now - lastTapTime > 1500L) {
                        tapCount = 1
                    } else {
                        tapCount++
                    }
                    lastTapTime = now

                    if (tapCount >= 5) {
                        showPinDialog = true
                        tapCount = 0
                    }
                }
        )
    }

    // L5: Diálogo de PIN para salir de modo sigilo
    if (showPinDialog) {
        var pinInput by remember { mutableStateOf("") }
        val pinState by viewModel.pinState.collectAsState()
        
        LaunchedEffect(pinState) {
            if (pinState is PinState.SuccessNormal) {
                onExitWithPin?.invoke()
                viewModel.resetState()
                showPinDialog = false
            }
        }
        
        // Restaurar brillo temporalmente para ver el diálogo
        DisposableEffect(Unit) {
            if (activity != null) {
                val window = activity.window
                val layoutParams = window.attributes
                layoutParams.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                window.attributes = layoutParams
            }
            onDispose {
                if (activity != null && !showPinDialog) {
                    val window = activity.window
                    val layoutParams = window.attributes
                    layoutParams.screenBrightness = 0.01f
                    window.attributes = layoutParams
                }
            }
        }

        AlertDialog(
            onDismissRequest = {
                showPinDialog = false
                pinInput = ""
                viewModel.resetState()
            },
            containerColor = Color(0xFF141418),
            titleContentColor = Color.White,
            textContentColor = Color(0xFFD1D5DB),
            title = { Text("Desactivar modo sigilo") },
            text = {
                Column {
                    Text("Ingresa tu PIN normal para salir del modo sigilo.")
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = pinInput,
                        onValueChange = { if (it.length <= 4) pinInput = it.filter { c -> c.isDigit() } },
                        label = { Text("PIN") },
                        singleLine = true,
                        shape = C3Shapes.Control,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        modifier = Modifier.fillMaxWidth(),
                        colors = androidx.compose.material3.OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = BrandPrimary,
                            unfocusedBorderColor = Color(0xFF3F3F46),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedLabelColor = Color(0xFFF4F4F5),
                            unfocusedLabelColor = Color(0xFF9CA3AF)
                        )
                    )

                    if (pinState is PinState.Error) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = (pinState as PinState.Error).message,
                            color = Color(0xFFFCA5A5),
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        if (pinInput.length == 4) {
                            viewModel.unlockFromStealth(pinInput)
                        }
                    },
                    enabled = pinInput.length == 4 && pinState !is PinState.Loading
                ) {
                    if (pinState is PinState.Loading) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), color = Color.White)
                    } else {
                        Text("Confirmar", color = Color.White)
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    showPinDialog = false
                    pinInput = ""
                    viewModel.resetState()
                }) {
                    Text("Cancelar", color = Color(0xFFA1A1AA))
                }
            }
        )
    }
}
