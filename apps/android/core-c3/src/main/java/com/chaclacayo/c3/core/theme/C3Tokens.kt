package com.chaclacayo.c3.core.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * Unified C3 Civic Ops color tokens synchronized with @c3/contracts/palette.json.
 * Strict semantic separation: StateOnSite (#0284C7) and StateEscalated (#B45309)
 * are distinct from CoactionViolet (#7A3DB8). Dark primary accent is C3Cyan (#18C7E8).
 */
object C3Colors {
    val Navy900 = Color(0xFF081A35)
    val PrimaryBlue = Color(0xFF0B2046)
    val PrimaryLight = Color(0xFF173A67)
    val C3Cyan = Color(0xFF18C7E8)
    val C3CyanSoft = Color(0xFFE4F9FD)
    val ActionBlue = Color(0xFF1B5DAA)

    val BackgroundDark = Color(0xFF07111F)
    val SurfaceDark = Color(0xFF0E1D31)
    val SurfaceRaised = Color(0xFF14263D)
    val BorderDark = Color(0xFF29405B)
    val TextMutedDark = Color(0xFFA8B6C7)
    val TextMutedOnNavy = Color(0xFFB8C7D9)

    val BackgroundLight = Color(0xFFF4F7FA)
    val SurfaceSubtle = Color(0xFFF8FAFC)
    val BorderLight = Color(0xFFDCE4EC)
    val TextPrimary = Color(0xFF152033)
    val TextSecondary = Color(0xFF5D6B7C)
    val White = Color(0xFFFFFFFF)

    val AlertRed = Color(0xFFD92D3C)
    val WarningOrange = Color(0xFFE49B24)
    val SuccessGreen = Color(0xFF1F8A5B)
    val CoactionViolet = Color(0xFF7A3DB8)
    val CoactionBgDark = Color(0xFF4C1D95)
    val CoactionBgSoft = Color(0xFFF4ECFC)

    val AccentBlue = Color(0xFF1B5DAA)
    val ServicePolice = AccentBlue
    val ServicePoliceBg = Color(0xFFE6F0FB)
    val HealthTeal = Color(0xFF0F8B8D)
    val ServiceHealth = HealthTeal
    val ServiceHealthBg = Color(0xFFE6F7F7)
    val FireOrange = Color(0xFFE56A1C)
    val ServiceFire = FireOrange
    val ServiceFireBg = Color(0xFFFFF1E8)

    val StatePending = AlertRed
    val StateEnRoute = Color(0xFFD97706)
    val StateOnSite = Color(0xFF0284C7)
    val StateEscalated = Color(0xFFB45309)
    val StateSuccess = SuccessGreen
    val StateCancelled = Color(0xFF64748B)
}

object C3Spacing {
    val Xs = 4.dp
    val Sm = 8.dp
    val Md = 16.dp
    val Lg = 24.dp
    val Xl = 32.dp
}

object C3Shapes {
    val Control = RoundedCornerShape(12.dp)
    val Card = RoundedCornerShape(16.dp)
    val Panel = RoundedCornerShape(20.dp)
}
