package com.chaclacayo.patrullaje.ui.theme

import androidx.annotation.DrawableRes
import androidx.compose.ui.graphics.Color
import com.chaclacayo.c3.core.R as CoreR
import com.google.android.gms.maps.model.MapStyleOptions

data class PatrolServiceMeta(
    val label: String,
    val color: Color,
    val bgColor: Color,
    @DrawableRes val iconRes: Int,
    @DrawableRes val vehicleRes: Int
)

fun resolvePatrolServiceMeta(tipo: String): PatrolServiceMeta = when (tipo) {
    "SALUD" -> PatrolServiceMeta(
        label = "Salud SAMU",
        color = Color(0xFF0A6C6E),
        bgColor = Color(0xFFE6F7F7),
        iconRes = CoreR.drawable.ic_c3_service_health,
        vehicleRes = CoreR.drawable.ic_vehicle_health
    )
    "BOMBEROS" -> PatrolServiceMeta(
        label = "Bomberos",
        color = Color(0xFFC2410C),
        bgColor = Color(0xFFFFF1E8),
        iconRes = CoreR.drawable.ic_c3_service_fire,
        vehicleRes = CoreR.drawable.ic_vehicle_fire
    )
    else -> PatrolServiceMeta(
        label = "Policía",
        color = BrandPrimary,
        bgColor = BrandSoft,
        iconRes = CoreR.drawable.ic_c3_service_police,
        vehicleRes = CoreR.drawable.ic_vehicle_police
    )
}

object PatrullajeMapStyle {
    // Warm sand daylight map matching Grafito & Piedra (#EFECE6 terrain, #FFFFFF roads, #FDE68A highways)
    private const val WARM_DAYLIGHT_JSON = """
    [
      {"elementType":"geometry","stylers":[{"color":"#efece6"}]},
      {"elementType":"labels.text.fill","stylers":[{"color":"#57534e"}]},
      {"elementType":"labels.text.stroke","stylers":[{"color":"#f8f7f4"}]},
      {"featureType":"landscape.man_made","elementType":"geometry.fill","stylers":[{"color":"#e5e1d8"}]},
      {"featureType":"poi","elementType":"labels.text.fill","stylers":[{"color":"#5c5651"}]},
      {"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#d9ecd0"}]},
      {"featureType":"road","elementType":"geometry","stylers":[{"color":"#ffffff"}]},
      {"featureType":"road.local","elementType":"geometry","stylers":[{"color":"#f8f7f4"}]},
      {"featureType":"road.arterial","elementType":"geometry.stroke","stylers":[{"color":"#e5e1d8"}]},
      {"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#fde68a"}]},
      {"featureType":"road.highway","elementType":"geometry.stroke","stylers":[{"color":"#f59e0b"},{"lightness":40}]},
      {"featureType":"road.highway","elementType":"labels.text.fill","stylers":[{"color":"#18181b"}]},
      {"featureType":"transit","elementType":"geometry","stylers":[{"color":"#e5e1d8"}]},
      {"featureType":"water","elementType":"geometry","stylers":[{"color":"#b2dfdb"}]}
    ]
    """

    // Neutral charcoal night map (#13151A terrain, #292E3B roads, #3E4554 highways, crisp #D4DAE4 labels)
    private const val NIGHT_STYLE_JSON = """
    [
      {"elementType":"geometry","stylers":[{"color":"#13151a"}]},
      {"elementType":"labels.text.fill","stylers":[{"color":"#d4dae4"}]},
      {"elementType":"labels.text.stroke","stylers":[{"color":"#13151a"}]},
      {"featureType":"administrative","elementType":"geometry.stroke","stylers":[{"color":"#2e3442"}]},
      {"featureType":"poi","elementType":"labels.text.fill","stylers":[{"color":"#9ba4b5"}]},
      {"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#172721"}]},
      {"featureType":"road","elementType":"geometry","stylers":[{"color":"#292e3b"}]},
      {"featureType":"road","elementType":"geometry.stroke","stylers":[{"color":"#13151a"}]},
      {"featureType":"road.local","elementType":"geometry","stylers":[{"color":"#1f232d"}]},
      {"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#3e4554"}]},
      {"featureType":"road.highway","elementType":"geometry.stroke","stylers":[{"color":"#101216"}]},
      {"featureType":"road.highway","elementType":"labels.text.fill","stylers":[{"color":"#f4f4f5"}]},
      {"featureType":"transit","elementType":"geometry","stylers":[{"color":"#1b1e26"}]},
      {"featureType":"water","elementType":"geometry","stylers":[{"color":"#132226"}]}
    ]
    """

    fun warmDaylight(): MapStyleOptions = MapStyleOptions(WARM_DAYLIGHT_JSON)
    fun darkNight(): MapStyleOptions = MapStyleOptions(NIGHT_STYLE_JSON)
}
