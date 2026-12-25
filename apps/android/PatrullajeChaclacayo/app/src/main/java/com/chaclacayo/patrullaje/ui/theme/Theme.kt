package com.chaclacayo.patrullaje.ui.theme

import android.app.Activity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import com.chaclacayo.c3.core.theme.C3Colors

// Grafito & Piedra — Daylight High-Contrast Field Palette (matches approved HTML spec)
val BrandPrimary = Color(0xFF18181B)
val BrandPrimaryTop = Color(0xFF2B2B30)
val BrandSoft = Color(0xFFEDEAE4)
val BrandInkOnPrimary = Color(0xFFFFFFFF)

val BgApp = Color(0xFFF6F5F2)
val SurfaceCard = Color(0xFFFFFFFF)
val SurfaceSubtle = Color(0xFFEFECE6)
val SurfaceInput = Color(0xFFF4F2ED)
val SurfaceRibbon = Color(0xFFFAF9F6)
val BorderSubtle = Color(0x1A18181B)   // rgba(24, 24, 27, 0.10)
val BorderStrong = Color(0x3818181B)   // rgba(24, 24, 27, 0.22)
val BorderInput = Color(0xFF8A847D)

val TextPrimary = Color(0xFF18181B)
val TextSecondary = Color(0xFF57534E)
val TextMutedLight = Color(0xFF5C5651)

val AlertRed = Color(0xFFD92D3C)
val AlertRedText = Color(0xFFB91C1C)
val AlertRedSoft = Color(0xFFFEECEF)
val WarningOrange = Color(0xFFF59E0B)
val WarningText = Color(0xFF92400E)
val WarningAmberSoft = Color(0xFFFEF3C7)
val SuccessGreen = Color(0xFF0F6E4A)
val SuccessGreenSoft = Color(0xFFE6F5EE)
val StateCancelled = Color(0xFF57534E)
val StateOnSite = C3Colors.StateOnSite
val StateEscalated = C3Colors.StateEscalated

val CoactionViolet = Color(0xFF6D28D9)
val CoactionSoft = Color(0xFFF3E8FF)
val CoactionBgDark = Color(0xFF4C1D95)
val CoactionSurfaceDark = Color(0xFF2E1065)

// Service indicator accents (used sparingly on badges/markers)
val AccentBlue = C3Colors.ServicePolice
val HealthTeal = C3Colors.ServiceHealth
val FireOrange = C3Colors.ServiceFire

// Compatibility aliases mapped safely to Grafito & Piedra / neutral tokens
val Navy900 = BrandPrimary
val PrimaryBlue = BrandPrimary
val PrimaryLight = BrandPrimaryTop
val C3Cyan = C3Colors.C3Cyan
val BackgroundDark = Color(0xFF13151A)
val SurfaceDark = Color(0xFF1B1E26)
val SurfaceRaised = Color(0xFF242833)
val BorderDark = Color(0xFF323746)
val TextMuted = TextSecondary

private val LightGrafitoColorScheme = lightColorScheme(
    primary = BrandPrimary,
    onPrimary = BrandInkOnPrimary,
    primaryContainer = BrandSoft,
    onPrimaryContainer = BrandPrimary,
    secondary = TextSecondary,
    onSecondary = Color.White,
    secondaryContainer = SurfaceSubtle,
    onSecondaryContainer = TextPrimary,
    background = BgApp,
    onBackground = TextPrimary,
    surface = SurfaceCard,
    onSurface = TextPrimary,
    surfaceVariant = SurfaceSubtle,
    onSurfaceVariant = TextSecondary,
    outline = BorderInput,
    outlineVariant = BorderSubtle,
    error = AlertRedText,
    onError = Color.White,
    errorContainer = AlertRedSoft,
    onErrorContainer = AlertRedText
)

@Composable
fun ThemePatrullaje(
    lightStatusBarIcons: Boolean = true,
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            WindowCompat.setDecorFitsSystemWindows(window, false)
            @Suppress("DEPRECATION")
            window.statusBarColor = Color.Transparent.toArgb()
            @Suppress("DEPRECATION")
            window.navigationBarColor = BgApp.toArgb()
            val controller = WindowCompat.getInsetsController(window, view)
            controller.isAppearanceLightStatusBars = lightStatusBarIcons
            controller.isAppearanceLightNavigationBars = true
        }
    }

    MaterialTheme(
        colorScheme = LightGrafitoColorScheme,
        typography = AppTypography,
        content = content
    )
}
