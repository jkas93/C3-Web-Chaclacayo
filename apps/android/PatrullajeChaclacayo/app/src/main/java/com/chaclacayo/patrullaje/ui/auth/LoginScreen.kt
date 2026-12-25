package com.chaclacayo.patrullaje.ui.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import com.chaclacayo.c3.core.R as CoreR
import com.chaclacayo.patrullaje.ui.theme.AlertRedSoft
import com.chaclacayo.patrullaje.ui.theme.AlertRedText
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderInput
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.C3TabularNumberStyle
import com.chaclacayo.patrullaje.ui.theme.SuccessGreen
import com.chaclacayo.patrullaje.ui.theme.SurfaceCard
import com.chaclacayo.patrullaje.ui.theme.SurfaceInput
import com.chaclacayo.patrullaje.ui.theme.SurfaceRibbon
import com.chaclacayo.patrullaje.ui.theme.SurfaceSubtle
import com.chaclacayo.patrullaje.ui.theme.TextMutedLight
import com.chaclacayo.patrullaje.ui.theme.TextPrimary
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(
    onNavigateToHome: () -> Unit,
    viewModel: LoginViewModel = hiltViewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    var showPassword by remember { mutableStateOf(false) }

    val scrollState = rememberScrollState()
    val coroutineScope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val formBringIntoView = remember { BringIntoViewRequester() }
    val submitBringIntoView = remember { BringIntoViewRequester() }

    val density = LocalDensity.current
    val imeBottomPx = WindowInsets.ime.getBottom(density)
    var hasFieldFocus by remember { mutableStateOf(false) }

    // Garantizar que al abrirse el teclado o enfocar un input, todo el formulario + botón queden visibles sobre el IME
    LaunchedEffect(imeBottomPx, hasFieldFocus, uiState.error) {
        if (imeBottomPx > 0 || hasFieldFocus) {
            delay(90)
            submitBringIntoView.bringIntoView()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
    ) {
        // Fondo con textura topográfica + micropuntos + gradiente cálido piedra
        LoginTopographicBackground(modifier = Modifier.fillMaxSize())

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.ime))
                .verticalScroll(scrollState)
                .padding(horizontal = 18.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // 1. Cabecera editorial balanceada
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = RoundedCornerShape16,
                        color = BrandPrimary,
                        shadowElevation = 8.dp
                    ) {
                        Box(
                            modifier = Modifier.size(52.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Image(
                                painter = painterResource(id = CoreR.drawable.ic_c3_mark),
                                contentDescription = "C3 Patrullaje",
                                modifier = Modifier.size(28.dp)
                            )
                        }
                    }

                    Surface(
                        shape = C3Shapes.Pill,
                        color = Color.White.copy(alpha = 0.90f),
                        border = BorderStroke(1.dp, BorderSubtle),
                        shadowElevation = 2.dp
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .background(SuccessGreen, CircleShape)
                            )
                            Spacer(Modifier.width(7.dp))
                            Text(
                                text = "Central C3 · Chaclacayo",
                                style = MaterialTheme.typography.labelMedium,
                                color = TextPrimary,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }

                Spacer(Modifier.height(16.dp))

                Text(
                    text = "SEGURIDAD CIUDADANA",
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary,
                    letterSpacing = 0.9.sp
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "C3 Patrullaje",
                    style = MaterialTheme.typography.headlineLarge,
                    color = TextPrimary
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Inicia sesión con tu cuenta institucional para activar turno y recibir despachos.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextSecondary
                )
            }

            Spacer(Modifier.height(18.dp))

            // 2. Tarjeta de Credencial Operativa (se desliza completo sobre el teclado al enfocar)
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .bringIntoViewRequester(formBringIntoView),
                shape = C3Shapes.Panel,
                color = SurfaceCard,
                border = BorderStroke(1.dp, BorderSubtle),
                shadowElevation = 8.dp
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    // Banda superior texturizada sutil
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(SurfaceRibbon)
                    ) {
                        Canvas(modifier = Modifier.matchParentSize()) {
                            val step = 18.dp.toPx()
                            var x = -size.height
                            while (x < size.width + size.height) {
                                drawLine(
                                    color = Color(0x0618181B),
                                    start = Offset(x, 0f),
                                    end = Offset(x + size.height, size.height),
                                    strokeWidth = 6.dp.toPx()
                                )
                                x += step
                            }
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "CREDENCIAL OPERATIVA",
                                style = MaterialTheme.typography.labelMedium,
                                color = TextPrimary,
                                fontWeight = FontWeight.ExtraBold
                            )
                            Text(
                                text = "UNIDAD EN TURNO",
                                style = C3TabularNumberStyle,
                                fontSize = 11.5.sp,
                                color = TextMutedLight
                            )
                        }
                    }

                    HorizontalDivider(color = BorderSubtle)

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 16.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = "Correo institucional",
                                style = MaterialTheme.typography.labelMedium,
                                fontSize = 13.sp,
                                color = TextPrimary
                            )
                            OutlinedTextField(
                                value = uiState.email,
                                onValueChange = viewModel::onEmailChanged,
                                placeholder = {
                                    Text("patrulla01@munichaclacayo.gob.pe", color = TextSecondary, fontSize = 14.sp)
                                },
                                leadingIcon = {
                                    Icon(Icons.Filled.Email, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(19.dp))
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .onFocusChanged { state ->
                                        if (state.isFocused) {
                                            hasFieldFocus = true
                                            coroutineScope.launch {
                                                delay(120)
                                                submitBringIntoView.bringIntoView()
                                            }
                                        } else {
                                            hasFieldFocus = false
                                        }
                                    },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Email,
                                    imeAction = ImeAction.Next
                                ),
                                keyboardActions = KeyboardActions(
                                    onNext = { focusManager.moveFocus(FocusDirection.Down) }
                                ),
                                shape = C3Shapes.Control,
                                colors = grafitoTextFieldColors()
                            )
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Contraseña o PIN",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontSize = 13.sp,
                                    color = TextPrimary
                                )
                                Text(
                                    text = "Asignado por C3",
                                    fontSize = 12.sp,
                                    color = TextMutedLight
                                )
                            }
                            OutlinedTextField(
                                value = uiState.password,
                                onValueChange = viewModel::onPasswordChanged,
                                placeholder = {
                                    Text("Ingresa tu contraseña", color = TextSecondary, fontSize = 14.sp)
                                },
                                leadingIcon = {
                                    Icon(Icons.Filled.Lock, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(19.dp))
                                },
                                trailingIcon = {
                                    IconButton(
                                        onClick = { showPassword = !showPassword },
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (showPassword) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                            contentDescription = if (showPassword) "Ocultar contraseña" else "Mostrar contraseña",
                                            tint = TextSecondary
                                        )
                                    }
                                },
                                visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .onFocusChanged { state ->
                                        if (state.isFocused) {
                                            hasFieldFocus = true
                                            coroutineScope.launch {
                                                delay(140)
                                                submitBringIntoView.bringIntoView()
                                            }
                                        } else {
                                            hasFieldFocus = false
                                        }
                                    },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Password,
                                    imeAction = ImeAction.Done
                                ),
                                keyboardActions = KeyboardActions(
                                    onDone = {
                                        keyboardController?.hide()
                                        focusManager.clearFocus()
                                        viewModel.login(onNavigateToHome)
                                    }
                                ),
                                shape = C3Shapes.Control,
                                colors = grafitoTextFieldColors()
                            )
                        }

                        uiState.error?.let { err ->
                            Surface(
                                shape = C3Shapes.Control,
                                color = AlertRedSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = err,
                                    color = AlertRedText,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp)
                                )
                            }
                        }

                        Button(
                            onClick = {
                                keyboardController?.hide()
                                focusManager.clearFocus()
                                viewModel.login(onNavigateToHome)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp)
                                .bringIntoViewRequester(submitBringIntoView),
                            enabled = !uiState.isLoading,
                            shape = C3Shapes.Pill,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = BrandPrimary,
                                contentColor = Color.White,
                                disabledContainerColor = BrandPrimary.copy(alpha = 0.55f),
                                disabledContentColor = Color.White
                            ),
                            elevation = ButtonDefaults.buttonElevation(defaultElevation = 4.dp)
                        ) {
                            if (uiState.isLoading) {
                                CircularProgressIndicator(
                                    color = Color.White,
                                    modifier = Modifier.size(22.dp),
                                    strokeWidth = 2.5.dp
                                )
                                Spacer(Modifier.width(10.dp))
                                Text("Verificando unidad…", fontWeight = FontWeight.Bold)
                            } else {
                                Text("Iniciar turno", style = MaterialTheme.typography.labelLarge)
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
            }

            Spacer(Modifier.height(18.dp))

            // 3. Banda operativa inferior con micropuntos
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = C3Shapes.Card,
                    color = SurfaceSubtle,
                    border = BorderStroke(1.dp, BorderSubtle),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(modifier = Modifier.fillMaxWidth()) {
                        Canvas(modifier = Modifier.matchParentSize()) {
                            val gap = 12.dp.toPx()
                            var y = 8.dp.toPx()
                            while (y < size.height) {
                                var x = 8.dp.toPx()
                                while (x < size.width) {
                                    drawCircle(
                                        color = Color(0x1018181B),
                                        radius = 1.dp.toPx(),
                                        center = Offset(x, y)
                                    )
                                    x += gap
                                }
                                y += gap
                            }
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(IntrinsicSize.Min)
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OpsTrustItem(
                                icon = Icons.Filled.LocationOn,
                                title = "GPS por turno",
                                subtitle = "Solo en servicio",
                                modifier = Modifier.weight(1f)
                            )
                            Box(
                                modifier = Modifier
                                    .padding(horizontal = 10.dp)
                                    .width(1.dp)
                                    .fillMaxHeight()
                                    .background(Color(0x1E18181B))
                            )
                            OpsTrustItem(
                                icon = Icons.Filled.Security,
                                title = "Despacho directo",
                                subtitle = "Enlace cifrado",
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }

                Text(
                    text = "Municipalidad Distrital de Chaclacayo · Soporte Central C3",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMutedLight,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

private val RoundedCornerShape16 = androidx.compose.foundation.shape.RoundedCornerShape(16.dp)

@Composable
private fun grafitoTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = Color.White,
    unfocusedContainerColor = SurfaceInput,
    focusedBorderColor = BrandPrimary,
    unfocusedBorderColor = BorderInput,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary,
    cursorColor = BrandPrimary,
    focusedLeadingIconColor = BrandPrimary,
    unfocusedLeadingIconColor = TextSecondary
)

@Composable
private fun OpsTrustItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Surface(
            shape = C3Shapes.Small,
            color = Color.White,
            border = BorderStroke(1.dp, BorderSubtle),
            shadowElevation = 1.dp,
            modifier = Modifier.size(32.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(icon, contentDescription = null, tint = TextPrimary, modifier = Modifier.size(16.dp))
            }
        }
        Column {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = TextPrimary,
                fontWeight = FontWeight.ExtraBold
            )
            Text(
                text = subtitle,
                fontSize = 11.5.sp,
                color = TextSecondary
            )
        }
    }
}

@Composable
private fun LoginTopographicBackground(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        // Gradiente cálido superior (#E7E2D8 -> transparente)
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFFE7E2D8), Color.Transparent),
                center = Offset(size.width * 0.82f, size.height * 0.08f),
                radius = size.width * 0.85f
            )
        )

        // Retícula sutil de micropuntos en tercio superior
        val dotGap = 16.dp.toPx()
        val maxY = size.height * 0.40f
        var y = 12.dp.toPx()
        while (y < maxY) {
            var x = 12.dp.toPx()
            while (x < size.width) {
                drawCircle(
                    color = Color(0x0F18181B),
                    radius = 1.dp.toPx(),
                    center = Offset(x, y)
                )
                x += dotGap
            }
            y += dotGap
        }

        // Curvas topográficas representando el valle de Chaclacayo
        val stroke = Stroke(width = 1.2.dp.toPx())
        val lineColor = Color(0x1118181B)

        fun drawContour(offsetY: Float, wave: Float) {
            val path = Path().apply {
                moveTo(-size.width * 0.08f, offsetY)
                cubicTo(
                    size.width * 0.25f, offsetY - wave,
                    size.width * 0.55f, offsetY + wave * 0.85f,
                    size.width * 1.08f, offsetY - wave * 0.35f
                )
            }
            drawPath(path = path, color = lineColor, style = stroke)
        }

        drawContour(size.height * 0.13f, 44.dp.toPx())
        drawContour(size.height * 0.17f, 48.dp.toPx())
        drawContour(size.height * 0.21f, 52.dp.toPx())
    }
}
