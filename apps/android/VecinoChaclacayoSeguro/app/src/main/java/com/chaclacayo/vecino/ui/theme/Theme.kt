package com.chaclacayo.vecino.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val MarfilOnixColorScheme = lightColorScheme(
    primary = BrandPrimary,
    onPrimary = BrandInkOnPrimary,
    secondary = BrandPrimaryTop,
    onSecondary = BrandInkOnPrimary,
    tertiary = WarningOrange,
    background = BgApp,
    surface = SurfaceCard,
    surfaceVariant = SurfaceSubtle,
    onBackground = TextPrimary,
    onSurface = TextPrimary,
    onSurfaceVariant = TextSecondary,
    error = AlertRed,
    outline = BorderStrong,
    outlineVariant = BorderColor
)

@Composable
fun VecinoChaclacayoSeguroTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    darkStatusBar: Boolean = false,
    content: @Composable () -> Unit
) {
    val colorScheme = MarfilOnixColorScheme
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            @Suppress("DEPRECATION")
            window.statusBarColor = if (darkStatusBar) android.graphics.Color.BLACK else colorScheme.background.toArgb()
            @Suppress("DEPRECATION")
            window.navigationBarColor = if (darkStatusBar) android.graphics.Color.BLACK else colorScheme.background.toArgb()
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !darkStatusBar
                isAppearanceLightNavigationBars = !darkStatusBar
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = AppTypography,
        content = content
    )
}
