package com.chaclacayo.vecino.ui.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.ui.components.C3TopAppBar
import com.chaclacayo.vecino.ui.theme.AlertRedSoft
import com.chaclacayo.vecino.ui.theme.AlertRedText
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceInput
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary
import kotlinx.coroutines.delay

@Composable
fun InitialAccessKeyScreen(
    onSuccess: () -> Unit,
    viewModel: InitialAccessKeyViewModel = hiltViewModel()
) {
    var accessKey by remember { mutableStateOf("") }
    var confirmation by remember { mutableStateOf("") }
    var showKeys by remember { mutableStateOf(false) }
    val uiState by viewModel.uiState.collectAsState()

    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val submitBringIntoView = remember { BringIntoViewRequester() }
    val imeBottomPx = WindowInsets.ime.getBottom(LocalDensity.current)
    var hasFocus by remember { mutableStateOf(false) }

    LaunchedEffect(uiState.completed) {
        if (uiState.completed) {
            onSuccess()
        }
    }

    LaunchedEffect(imeBottomPx, hasFocus) {
        if (imeBottomPx > 0 || hasFocus) {
            delay(90)
            submitBringIntoView.bringIntoView()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
    ) {
        C3TopAppBar(
            title = "Activación de cuenta",
            subtitle = "Paso 1 de 2 · Nueva clave personal"
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.ime))
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(1.dp, BorderColor),
                shadowElevation = C3Elevation.Float
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(
                        shape = C3Shapes.Pill,
                        color = BgApp,
                        border = BorderStroke(C3Border.Subtle, BorderColor),
                        shadowElevation = C3Elevation.Card
                    ) {
                        Text(
                            text = "SEGURIDAD OBLIGATORIA",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                        )
                    }
                    Text(
                        text = "Define tu clave personal",
                        style = MaterialTheme.typography.titleLarge,
                        color = TextPrimary
                    )
                    Text(
                        text = "Reemplaza la clave temporal entregada en tu registro municipal por una contraseña propia de al menos 8 caracteres.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                }
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = C3Shapes.Card,
                color = SurfaceCard,
                border = BorderStroke(1.dp, BorderColor),
                shadowElevation = C3Elevation.Float
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Nueva clave personal", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        OutlinedTextField(
                            value = accessKey,
                            onValueChange = { accessKey = it },
                            placeholder = { Text("Mínimo 8 caracteres", color = TextMuted) },
                            leadingIcon = { Icon(Icons.Outlined.Lock, contentDescription = null, tint = TextMuted) },
                            trailingIcon = {
                                IconButton(onClick = { showKeys = !showKeys }) {
                                    Icon(
                                        imageVector = if (showKeys) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                        contentDescription = if (showKeys) "Ocultar" else "Mostrar",
                                        tint = TextSecondary
                                    )
                                }
                            },
                            visualTransformation = if (showKeys) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Next),
                            keyboardActions = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Down) }),
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .onFocusChanged { hasFocus = it.isFocused },
                            shape = C3Shapes.Small,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = SurfaceCard,
                                unfocusedContainerColor = SurfaceInput,
                                focusedBorderColor = BrandPrimary,
                                unfocusedBorderColor = BorderStrong
                            )
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Confirmar nueva clave", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        OutlinedTextField(
                            value = confirmation,
                            onValueChange = { confirmation = it },
                            placeholder = { Text("Repite la misma clave", color = TextMuted) },
                            leadingIcon = { Icon(Icons.Outlined.Lock, contentDescription = null, tint = TextMuted) },
                            visualTransformation = if (showKeys) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(
                                onDone = {
                                    keyboardController?.hide()
                                    viewModel.submit(accessKey, confirmation)
                                }
                            ),
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .onFocusChanged { hasFocus = it.isFocused },
                            shape = C3Shapes.Small,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = SurfaceCard,
                                unfocusedContainerColor = SurfaceInput,
                                focusedBorderColor = BrandPrimary,
                                unfocusedBorderColor = BorderStrong
                            )
                        )
                    }

                    uiState.error?.let {
                        Surface(
                            shape = C3Shapes.Small,
                            color = AlertRedSoft,
                            border = BorderStroke(C3Border.Subtle, AlertRedText.copy(alpha = 0.2f)),
                            shadowElevation = C3Elevation.Card,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = it,
                                color = AlertRedText,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }

                    Button(
                        onClick = {
                            keyboardController?.hide()
                            viewModel.submit(accessKey, confirmation)
                        },
                        enabled = !uiState.loading,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .bringIntoViewRequester(submitBringIntoView),
                        shape = C3Shapes.Control,
                        colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = BrandInkOnPrimary)
                    ) {
                        if (uiState.loading) {
                            CircularProgressIndicator(color = BrandInkOnPrimary, modifier = Modifier.size(22.dp), strokeWidth = 2.5.dp)
                        } else {
                            Text("Guardar clave y continuar", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        }
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}
