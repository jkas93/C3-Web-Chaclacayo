package com.chaclacayo.c3.core.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** Unified C3 Civic Ops color tokens synchronized with @c3/contracts/palette.json */
object C3Colors {
    val Navy900 = Color(0xFF081A35)
    val PrimaryBlue = Color(0xFF0B2046)
    val PrimaryLight = Color(0xFF173A67)
    val C3Cyan = Color(0xFF18C7E8)
    val C3CyanSoft = Color(0xFFE4F9FD)

    val BackgroundDark = Color(0xFF07111F)
    val SurfaceDark = Color(0xFF0E1D31)
    val SurfaceRaised = Color(0xFF14263D)
    val BorderDark = Color(0xFF29405B)
    val TextMutedDark = Color(0xFFA8B6C7)

    val BackgroundLight = Color(0xFFF4F7FA)
    val SurfaceSubtle = Color(0xFFF8FAFC)
    val BorderLight = Color(0xFFDCE4EC)
    val TextPrimary = Color(0xFF152033)
    val TextSecondary = Color(0xFF5D6B7C)
    val White = Color(0xFFFFFFFF)

    val AlertRed = Color(0xFFD92D3C)
    val WarningOrange = Color(0xFFE49B24)
    val SuccessGreen = Color(0xFF2E8B57)
    val CoactionViolet = Color(0xFF7A3DB8)
    val AccentBlue = Color(0xFF1B5DAA)
    val HealthTeal = Color(0xFF0F8B8D)
    val FireOrange = Color(0xFFE56A1C)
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
