package com.chaclacayo.vecino.ui.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.Badge
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.VerifiedUser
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.vecino.R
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
import com.chaclacayo.vecino.ui.theme.C3TabularNumberStyle
import com.chaclacayo.vecino.ui.theme.SuccessGreen
import com.chaclacayo.vecino.ui.theme.SuccessGreenSoft
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.SurfaceInput
import com.chaclacayo.vecino.ui.theme.TextMuted
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(
    onLoginSuccess: () -> Unit,
    viewModel: LoginViewModel = hiltViewModel()
) {
    var dni by remember { mutableStateOf("") }
    var accessKey by remember { mutableStateOf("") }
    var showAccessKey by remember { mutableStateOf(false) }

    val loginState by viewModel.loginState.collectAsState()

    val scrollState = rememberScrollState()
    val coroutineScope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val submitBringIntoView = remember { BringIntoViewRequester() }
    val density = LocalDensity.current
    val imeBottomPx = WindowInsets.ime.getBottom(density)
    var hasFieldFocus by remember { mutableStateOf(false) }

    LaunchedEffect(loginState) {
        if (loginState is LoginState.Success) {
            onLoginSuccess()
        }
    }

    LaunchedEffect(imeBottomPx, hasFieldFocus, loginState) {
        if (imeBottomPx > 0 || hasFieldFocus) {
            delay(90)
            submitBringIntoView.bringIntoView()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
            .statusBarsPadding()
            .windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.ime))
            .verticalScroll(scrollState)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Bloque Institucional / Architectural Masthead
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Card,
            color = SurfaceCard,
            border = BorderStroke(C3Border.Subtle, BorderColor),
            shadowElevation = C3Elevation.Float
        ) {
            Box(modifier = Modifier.fillMaxWidth()) {
                MastheadGridWatermark(modifier = Modifier.matchParentSize())

                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Image(
                                painter = painterResource(id = R.drawable.ic_vecino_c3_mark),
                                contentDescription = "Central C3 Chaclacayo",
                                modifier = Modifier.size(40.dp)
                            )
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(
                                    text = "CENTRAL C3",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextMuted
                                )
                                Text(
                                    text = "Vecino Seguro",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                            }
                        }

                        Surface(
                            shape = C3Shapes.Pill,
                            color = SuccessGreenSoft
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .background(SuccessGreen, CircleShape)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = "En línea 24/7",
                                    color = SuccessGreen,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    Spacer(Modifier.height(16.dp))

                    Text(
                        text = "Acceso al sistema de respuesta ciudadana",
                        style = MaterialTheme.typography.headlineMedium,
                        color = TextPrimary
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Identifícate con tu DNI registrado en la Municipalidad de Chaclacayo para activar despachos SOS y seguimiento GPS.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                }
            }
        }

        // 2. Formulario de acceso
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Card,
            color = SurfaceCard,
            border = BorderStroke(C3Border.Subtle, BorderColor),
            shadowElevation = C3Elevation.Float
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                if (loginState is LoginState.Error) {
                    Surface(
                        shape = C3Shapes.Small,
                        color = AlertRedSoft,
                        border = BorderStroke(C3Border.Subtle, AlertRedText.copy(alpha = 0.20f)),
                        shadowElevation = C3Elevation.Card,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.ErrorOutline,
                                contentDescription = null,
                                tint = AlertRedText,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = (loginState as LoginState.Error).message,
                                color = AlertRedText,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                lineHeight = 17.sp
                            )
                        }
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Documento Nacional de Identidad",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary
                    )
                    OutlinedTextField(
                        value = dni,
                        onValueChange = { if (it.length <= 8) dni = it.filter { ch -> ch.isDigit() } },
                        placeholder = { Text("00000000", color = TextMuted) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Outlined.Badge,
                                contentDescription = null,
                                tint = TextMuted
                            )
                        },
                        textStyle = C3TabularNumberStyle.copy(fontSize = 15.sp, color = TextPrimary),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Number,
                            imeAction = ImeAction.Next
                        ),
                        keyboardActions = KeyboardActions(
                            onNext = { focusManager.moveFocus(FocusDirection.Down) }
                        ),
                        singleLine = true,
                        shape = C3Shapes.Small,
                        modifier = Modifier
                            .fillMaxWidth()
                            .onFocusChanged { state ->
                                hasFieldFocus = state.isFocused
                                if (state.isFocused) {
                                    coroutineScope.launch {
                                        delay(80)
                                        submitBringIntoView.bringIntoView()
                                    }
                                }
                            },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = SurfaceCard,
                            unfocusedContainerColor = SurfaceInput,
                            focusedBorderColor = BrandPrimary,
                            unfocusedBorderColor = BorderStrong,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary
                        )
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Clave de acceso",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary
                    )
                    OutlinedTextField(
                        value = accessKey,
                        onValueChange = { accessKey = it },
                        placeholder = { Text("Ingresa tu clave", color = TextMuted) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Outlined.Lock,
                                contentDescription = null,
                                tint = TextMuted
                            )
                        },
                        trailingIcon = {
                            IconButton(onClick = { showAccessKey = !showAccessKey }) {
                                Icon(
                                    imageVector = if (showAccessKey) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                    contentDescription = if (showAccessKey) "Ocultar clave" else "Mostrar clave",
                                    tint = TextSecondary
                                )
                            }
                        },
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = {
                                keyboardController?.hide()
                                if (dni.isNotEmpty() && accessKey.isNotEmpty()) {
                                    viewModel.login(dni, accessKey)
                                }
                            }
                        ),
                        visualTransformation = if (showAccessKey) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        shape = C3Shapes.Small,
                        modifier = Modifier
                            .fillMaxWidth()
                            .onFocusChanged { state ->
                                hasFieldFocus = state.isFocused
                                if (state.isFocused) {
                                    coroutineScope.launch {
                                        delay(80)
                                        submitBringIntoView.bringIntoView()
                                    }
                                }
                            },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = SurfaceCard,
                            unfocusedContainerColor = SurfaceInput,
                            focusedBorderColor = BrandPrimary,
                            unfocusedBorderColor = BorderStrong,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary
                        )
                    )
                }

                Button(
                    onClick = {
                        keyboardController?.hide()
                        viewModel.login(dni, accessKey)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(54.dp)
                        .bringIntoViewRequester(submitBringIntoView),
                    enabled = loginState !is LoginState.Loading && dni.isNotEmpty() && accessKey.isNotEmpty(),
                    shape = C3Shapes.Control,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = BrandPrimary,
                        contentColor = BrandInkOnPrimary
                    )
                ) {
                    if (loginState is LoginState.Loading) {
                        CircularProgressIndicator(
                            color = BrandInkOnPrimary,
                            modifier = Modifier.size(22.dp),
                            strokeWidth = 2.5.dp
                        )
                    } else {
                        Text(
                            text = "Continuar al panel",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(Modifier.width(8.dp))
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }

        // 3. Nota informativa de activación
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = C3Shapes.Control,
            color = SurfaceCard,
            border = BorderStroke(C3Border.Subtle, BorderColor),
            shadowElevation = C3Elevation.Card
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Outlined.VerifiedUser,
                    contentDescription = null,
                    tint = BrandPrimary,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(Modifier.width(12.dp))
                Text(
                    text = "Activación en dos pasos: en tu primer acceso definirás una clave personal y un PIN rápido de seguridad.",
                    fontSize = 12.sp,
                    lineHeight = 17.sp,
                    color = TextSecondary
                )
            }
        }
    }
}

@Composable
private fun MastheadGridWatermark(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val stepPx = 24.dp.toPx()
        val strokeColor = Color(0x0D18181B)
        var x = 0f
        while (x <= size.width) {
            drawLine(
                color = strokeColor,
                start = Offset(x, 0f),
                end = Offset(x, size.height),
                strokeWidth = 1f
            )
            x += stepPx
        }
        var y = 0f
        while (y <= size.height) {
            drawLine(
                color = strokeColor,
                start = Offset(0f, y),
                end = Offset(size.width, y),
                strokeWidth = 1f
            )
            y += stepPx
        }
        val center = Offset(size.width * 0.88f, size.height * 0.22f)
        drawCircle(color = strokeColor, radius = 64.dp.toPx(), center = center, style = Stroke(1f))
        drawCircle(color = strokeColor, radius = 96.dp.toPx(), center = center, style = Stroke(1f))
    }
}
