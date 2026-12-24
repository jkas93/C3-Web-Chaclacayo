package com.chaclacayo.patrullaje.ui.theme

import android.app.Activity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

// #7 FIX: Unified palette across ecosystem — matches Web-C3 and Vecino
val Navy900 = Color(0xFF081A35)
val PrimaryBlue = Color(0xFF0B2046)
val PrimaryLight = Color(0xFF173A67)
val C3Cyan = Color(0xFF18C7E8)
val BackgroundDark = Color(0xFF07111F)
val SurfaceDark = Color(0xFF0E1D31)
val SurfaceRaised = Color(0xFF14263D)
val BorderDark = Color(0xFF29405B)
val TextMuted = Color(0xFFA8B6C7)
val AlertRed = Color(0xFFD92D3C)
val SuccessGreen = Color(0xFF2E8B57)
val WarningOrange = Color(0xFFE49B24)
val AccentBlue = Color(0xFF5EA9FF)
val HealthTeal = Color(0xFF2CB5B7)
val FireOrange = Color(0xFFE56A1C)

private val DarkColorScheme = darkColorScheme(
    primary = PrimaryBlue,
    secondary = C3Cyan,
    background = BackgroundDark,
    surface = SurfaceDark,
    surfaceVariant = SurfaceRaised,
    outline = BorderDark,
    error = AlertRed,
    onPrimary = Color.White,
    onBackground = Color.White,
    onSurface = Color.White,
)

@Composable
fun ThemePatrullaje(
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            @Suppress("DEPRECATION")
            window.statusBarColor = PrimaryBlue.toArgb()
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false
        }
    }

    MaterialTheme(
        colorScheme = DarkColorScheme,
        typography = AppTypography,
        content = content
    )
}
