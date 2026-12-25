package com.chaclacayo.vecino.ui.perfil.options

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.ui.components.C3SurfaceCard
import com.chaclacayo.vecino.ui.components.C3TopAppBar
import com.chaclacayo.vecino.ui.theme.AlertRedSoft
import com.chaclacayo.vecino.ui.theme.AlertRedText
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.C3TabularNumberStyle
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceInput
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.WarningAmberSoft
import com.chaclacayo.vecino.ui.theme.WarningText
import kotlinx.coroutines.delay

@Composable
fun CambiarContrasenaScreen(
    onBack: () -> Unit,
    viewModel: CambiarContrasenaViewModel = hiltViewModel()
) {
    var currentPin by remember { mutableStateOf("") }
    var newPin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }

    val uiState by viewModel.uiState.collectAsState()
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val submitBringIntoView = remember { BringIntoViewRequester() }
    val imeBottomPx = WindowInsets.ime.getBottom(LocalDensity.current)
    var hasFocus by remember { mutableStateOf(false) }

    LaunchedEffect(uiState) {
        if (uiState is CambiarPinState.Success) {
            viewModel.resetState()
            onBack()
        }
    }

    LaunchedEffect(imeBottomPx, hasFocus) {
        if (imeBottomPx > 0 || hasFocus) {
            delay(90)
            submitBringIntoView.bringIntoView()
        }
    }

    Scaffold(
        topBar = {
            C3TopAppBar(
                title = "Cambiar PIN rápido",
                subtitle = "PIN numérico de 4 dígitos",
                onBack = onBack
            )
        },
        containerColor = BgApp
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.ime))
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            C3SurfaceCard {
                val fieldColors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = SurfaceCard,
                    unfocusedContainerColor = SurfaceInput,
                    focusedBorderColor = BrandPrimary,
                    unfocusedBorderColor = BorderStrong,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary
                )

                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("PIN actual", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        OutlinedTextField(
                            value = currentPin,
                            onValueChange = { if (it.length <= 4) currentPin = it.filter { c -> c.isDigit() } },
                            placeholder = { Text("••••", color = TextMuted) },
                            textStyle = C3TabularNumberStyle.copy(fontSize = 16.sp, color = TextPrimary),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Next),
                            keyboardActions = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Down) }),
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .onFocusChanged { hasFocus = it.isFocused },
                            shape = C3Shapes.Small,
                            colors = fieldColors
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Nuevo PIN (4 dígitos)", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        OutlinedTextField(
                            value = newPin,
                            onValueChange = { if (it.length <= 4) newPin = it.filter { c -> c.isDigit() } },
                            placeholder = { Text("••••", color = TextMuted) },
                            textStyle = C3TabularNumberStyle.copy(fontSize = 16.sp, color = TextPrimary),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Next),
                            keyboardActions = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Down) }),
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .onFocusChanged { hasFocus = it.isFocused },
                            shape = C3Shapes.Small,
                            colors = fieldColors
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Confirmar nuevo PIN", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        OutlinedTextField(
                            value = confirmPin,
                            onValueChange = { if (it.length <= 4) confirmPin = it.filter { c -> c.isDigit() } },
                            placeholder = { Text("••••", color = TextMuted) },
                            textStyle = C3TabularNumberStyle.copy(fontSize = 16.sp, color = TextPrimary),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(
                                onDone = {
                                    keyboardController?.hide()
                                    if (currentPin.length == 4 && newPin.length == 4 && confirmPin == newPin) {
                                        viewModel.updatePin(currentPin, newPin)
                                    }
                                }
                            ),
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .onFocusChanged { hasFocus = it.isFocused },
                            shape = C3Shapes.Small,
                            colors = fieldColors
                        )
                    }

                    Surface(
                        shape = C3Shapes.Small,
                        color = WarningAmberSoft,
                        border = BorderStroke(C3Border.Subtle, WarningText.copy(alpha = 0.20f)),
                        shadowElevation = C3Elevation.Card,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "Evita usar el PIN de coacción reservado como tu PIN habitual de ingreso.",
                            color = WarningText,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            modifier = Modifier.padding(11.dp)
                        )
                    }

                    if (newPin.isNotEmpty() && confirmPin.isNotEmpty() && newPin != confirmPin) {
                        Surface(
                            shape = C3Shapes.Small,
                            color = AlertRedSoft,
                            border = BorderStroke(C3Border.Subtle, AlertRedText.copy(alpha = 0.20f)),
                            shadowElevation = C3Elevation.Card,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Los nuevos PINs no coinciden.",
                                color = AlertRedText,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(11.dp)
                            )
                        }
                    }

                    if (uiState is CambiarPinState.Error) {
                        Surface(
                            shape = C3Shapes.Small,
                            color = AlertRedSoft,
                            border = BorderStroke(C3Border.Subtle, AlertRedText.copy(alpha = 0.20f)),
                            shadowElevation = C3Elevation.Card,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = (uiState as CambiarPinState.Error).message,
                                color = AlertRedText,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(11.dp)
                            )
                        }
                    }

                    Button(
                        onClick = {
                            keyboardController?.hide()
                            if (newPin.length == 4 && confirmPin == newPin) {
                                viewModel.updatePin(currentPin, newPin)
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .bringIntoViewRequester(submitBringIntoView),
                        shape = C3Shapes.Control,
                        enabled = currentPin.length == 4 && newPin.length == 4 && confirmPin == newPin && uiState !is CambiarPinState.Loading,
                        colors = ButtonDefaults.buttonColors(containerColor = BrandPrimary, contentColor = BrandInkOnPrimary)
                    ) {
                        if (uiState is CambiarPinState.Loading) {
                            CircularProgressIndicator(color = BrandInkOnPrimary, modifier = Modifier.size(22.dp), strokeWidth = 2.5.dp)
                        } else {
                            Text("Guardar nuevo PIN", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}
