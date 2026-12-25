package com.chaclacayo.vecino.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp

object C3Spacing {
    val Xs = 4.dp
    val Sm = 8.dp
    val Md = 16.dp
    val Lg = 24.dp
    val Xl = 32.dp
}

object C3Shapes {
    val Small = RoundedCornerShape(10.dp)
    val Control = RoundedCornerShape(12.dp)
    val Card = RoundedCornerShape(18.dp)
    val Panel = RoundedCornerShape(24.dp)
    val Pill = RoundedCornerShape(999.dp)
}

// Elevaciones de sombra coherentes con el prototipo HTML (Marfil & Ónix)
// shadow-card: sutil, shadow-float: flotante, shadow-cta: CTA elevada
object C3Elevation {
    val Card = 2.dp
    val Float = 8.dp
    val Cta = 6.dp
    val Panel = 12.dp
    val NavIsland = 10.dp
    val Dialog = 24.dp
    val Sheet = 16.dp
}

// Grosores de borde coherentes con el prototipo
object C3Border {
    val Hairline = 0.5.dp
    val Subtle = 1.dp
    val Strong = 1.5.dp
}
