package com.chaclacayo.vecino.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderColor
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.C3Shapes
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.TextPrimary
import com.chaclacayo.vecino.ui.theme.TextSecondary

@Composable
fun C3PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null,
    containerColor: Color = BrandPrimary,
    heightDp: Dp = 54.dp
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(heightDp),
        shape = C3Shapes.Control,
        colors = ButtonDefaults.buttonColors(
            containerColor = containerColor,
            contentColor = BrandInkOnPrimary
        ),
        elevation = ButtonDefaults.elevatedButtonElevation(
            defaultElevation = if (enabled) C3Elevation.Cta else 0.dp
        )
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(19.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun C3StatusBanner(
    text: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    color: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = C3Shapes.Control,
        color = color.copy(alpha = 0.08f),
        border = BorderStroke(C3Border.Subtle, color.copy(alpha = 0.24f)),
        shadowElevation = C3Elevation.Card
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(text, color = color, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        }
    }
}

@Composable
fun C3NeutralSurface(
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier,
        shape = C3Shapes.Card,
        color = SurfaceCard,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Card,
        content = content
    )
}

@Composable
fun C3TopAppBar(
    title: String,
    onBack: (() -> Unit)? = null,
    subtitle: String? = null
) {
    Surface(
        color = SurfaceCard,
        modifier = Modifier.fillMaxWidth()
            .statusBarsPadding(),
        shadowElevation = C3Elevation.Card
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (onBack != null) {
                    Surface(
                        onClick = onBack,
                        shape = C3Shapes.Control,
                        color = BgApp,
                        border = BorderStroke(C3Border.Subtle, BorderColor),
                        modifier = Modifier.size(44.dp),
                        shadowElevation = C3Elevation.Card
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Regresar",
                                tint = TextPrimary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                    Spacer(Modifier.width(12.dp))
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = TextPrimary,
                        maxLines = 1
                    )
                    if (!subtitle.isNullOrBlank()) {
                        Text(
                            text = subtitle,
                            fontSize = 12.sp,
                            color = TextSecondary,
                            maxLines = 1
                        )
                    }
                }
            }
            HorizontalDivider(color = BorderColor)
        }
    }
}

@Composable
fun C3SurfaceCard(
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = C3Shapes.Card,
        color = SurfaceCard,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = C3Elevation.Card,
        content = content
    )
}

@Composable
fun C3InfoRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    value: String,
    valueColor: Color = TextPrimary,
    iconTint: Color = TextSecondary
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(imageVector = icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(19.dp))
        Spacer(Modifier.width(12.dp))
        Column {
            Text(text = label, fontSize = 12.sp, color = TextSecondary)
            Text(text = value, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = valueColor)
        }
    }
}

/**
 * C3SosSurface — Superficie de tarjeta SOS con sombra y borde profesionales.
 */
@Composable
fun C3SosSurface(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    enabled: Boolean = true,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier,
        onClick = { onClick?.invoke() },
        enabled = enabled,
        shape = C3Shapes.Card,
        color = SurfaceCard,
        border = BorderStroke(C3Border.Subtle, BorderColor),
        shadowElevation = if (enabled) C3Elevation.Float else 0.dp,
        content = content
    )
}

/**
 * C3HeroSosSurface — Superficie hero de despacho SOS (fondo oscuro de marca).
 */
@Composable
fun C3HeroSosSurface(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    enabled: Boolean = true,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = modifier,
        onClick = { onClick?.invoke() },
        enabled = enabled,
        shape = RoundedCornerShape(20.dp),
        color = BrandPrimary,
        border = BorderStroke(1.dp, Color(0x1AFFFFFF)),
        shadowElevation = if (enabled) C3Elevation.Cta else 0.dp,
        content = content
    )
}
