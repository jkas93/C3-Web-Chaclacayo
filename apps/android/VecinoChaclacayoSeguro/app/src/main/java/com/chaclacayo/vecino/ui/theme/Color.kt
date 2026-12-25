package com.chaclacayo.vecino.ui.theme

import androidx.annotation.DrawableRes
import androidx.compose.ui.graphics.Color
import com.chaclacayo.c3.core.R as CoreR

// Marfil & Onix Executive Civic Tokens (zero cyan/blue wash)
val BrandPrimary = Color(0xFF18181B)
val BrandPrimaryTop = Color(0xFF27272A)
val BrandSoft = Color(0xFFEFECE6)
val BrandInkOnPrimary = Color(0xFFFFFFFF)

val BgApp = Color(0xFFF8F7F4)
val SurfaceCard = Color(0xFFFFFFFF)
val SurfaceSubtle = Color(0xFFEFECE6)
val SurfaceInput = Color(0xFFF4F2ED)
val SurfaceRibbon = Color(0xFFFAF9F6)

val BorderColor = Color(0x1718181B)       // ~9% rgba(24,24,27,0.09)
val BorderStrong = Color(0x2E18181B)      // ~18% rgba(24,24,27,0.18)
val BorderInput = Color(0xFF9CA3AF)

val TextPrimary = Color(0xFF18181B)
val TextSecondary = Color(0xFF52525B)
val TextMuted = Color(0xFF71717A)

val AlertRed = Color(0xFFDC2626)
val AlertRedText = Color(0xFFB91C1C)
val AlertRedSoft = Color(0xFFFEF2F2)
val WarningOrange = Color(0xFFD97706)
val WarningText = Color(0xFF92400E)
val WarningAmberSoft = Color(0xFFFFFBEB)
val SuccessGreen = Color(0xFF047857)
val SuccessGreenSoft = Color(0xFFECFDF5)

val CoactionViolet = Color(0xFF6D28D9)
val CoactionBgSoft = Color(0xFFF5F3FF)

val ServicePolice = Color(0xFF18181B)
val ServicePoliceBg = Color(0xFFEFECE6)
val ServiceHealth = Color(0xFF0F766E)
val ServiceHealthBg = Color(0xFFF0F9F8)
val ServiceFire = Color(0xFFB45309)
val ServiceFireBg = Color(0xFFFDF7ED)

val StatePending = AlertRedText
val StateEnRoute = WarningText
val StateOnSite = ServiceHealth
val StateEscalated = WarningText
val StateCancelled = TextSecondary

// Legacy compatibility aliases used by existing call sites
val Navy900 = BrandPrimary
val PrimaryBlue = BrandPrimary
val PrimaryLight = BrandPrimaryTop
val C3Cyan = BrandPrimary
val C3CyanSoft = SurfaceSubtle
val BackgroundLight = BgApp
val TextMutedOnNavy = Color(0xFFA1A1AA)
val White = SurfaceCard

val PoliceGradientStart = ServicePolice
val PoliceGradientEnd = BrandPrimaryTop
val HealthGradientStart = ServiceHealth
val HealthGradientEnd = Color(0xFF0B6F71)
val FireGradientStart = ServiceFire
val FireGradientEnd = Color(0xFF9A3412)

data class VecinoServiceMeta(
    val label: String,
    val shortCode: String,
    val color: Color,
    val softBg: Color,
    @DrawableRes val iconRes: Int,
    @DrawableRes val vehicleRes: Int
)

fun resolveVecinoServiceMeta(tipo: String): VecinoServiceMeta = when (tipo.uppercase()) {
    "SALUD", "AMBULANCIA", "MEDICA" -> VecinoServiceMeta(
        label = "Urgencia médica SAMU",
        shortCode = "SAMU · 106",
        color = ServiceHealth,
        softBg = ServiceHealthBg,
        iconRes = CoreR.drawable.ic_c3_service_health,
        vehicleRes = CoreR.drawable.ic_vehicle_health
    )
    "BOMBEROS", "INCENDIO" -> VecinoServiceMeta(
        label = "Bomberos CGBVP",
        shortCode = "CGBVP · 116",
        color = ServiceFire,
        softBg = ServiceFireBg,
        iconRes = CoreR.drawable.ic_c3_service_fire,
        vehicleRes = CoreR.drawable.ic_vehicle_fire
    )
    else -> VecinoServiceMeta(
        label = "Policía y Serenazgo",
        shortCode = "C3 · 105",
        color = ServicePolice,
        softBg = ServicePoliceBg,
        iconRes = CoreR.drawable.ic_c3_service_police,
        vehicleRes = CoreR.drawable.ic_vehicle_police
    )
}
