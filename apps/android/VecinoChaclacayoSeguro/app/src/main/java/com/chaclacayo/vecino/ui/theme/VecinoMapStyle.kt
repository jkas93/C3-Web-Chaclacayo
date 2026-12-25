package com.chaclacayo.vecino.ui.theme

import com.google.android.gms.maps.model.MapStyleOptions

object VecinoMapStyle {
    private const val WARM_DAYLIGHT_JSON = """
    [
      {"elementType":"geometry","stylers":[{"color":"#f2f1ed"}]},
      {"elementType":"labels.text.fill","stylers":[{"color":"#374151"}]},
      {"elementType":"labels.text.stroke","stylers":[{"color":"#f8f7f4"}]},
      {"featureType":"landscape.man_made","elementType":"geometry.fill","stylers":[{"color":"#e5e4df"}]},
      {"featureType":"poi","elementType":"labels.text.fill","stylers":[{"color":"#52525b"}]},
      {"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#dcead6"}]},
      {"featureType":"road","elementType":"geometry","stylers":[{"color":"#ffffff"}]},
      {"featureType":"road.local","elementType":"geometry","stylers":[{"color":"#f8f7f4"}]},
      {"featureType":"road.arterial","elementType":"geometry.stroke","stylers":[{"color":"#e5e4df"}]},
      {"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#fde9b2"}]},
      {"featureType":"road.highway","elementType":"geometry.stroke","stylers":[{"color":"#d6ceba"}]},
      {"featureType":"road.highway","elementType":"labels.text.fill","stylers":[{"color":"#18181b"}]},
      {"featureType":"transit","elementType":"geometry","stylers":[{"color":"#e5e4df"}]},
      {"featureType":"water","elementType":"geometry","stylers":[{"color":"#c8e3e6"}]}
    ]
    """

    private const val NIGHT_STYLE_JSON = """
    [
      {"elementType":"geometry","stylers":[{"color":"#111318"}]},
      {"elementType":"labels.text.fill","stylers":[{"color":"#d1d5db"}]},
      {"elementType":"labels.text.stroke","stylers":[{"color":"#111318"}]},
      {"featureType":"administrative","elementType":"geometry.stroke","stylers":[{"color":"#2d3342"}]},
      {"featureType":"poi","elementType":"labels.text.fill","stylers":[{"color":"#9ca3af"}]},
      {"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#16241e"}]},
      {"featureType":"road","elementType":"geometry","stylers":[{"color":"#2d3342"}]},
      {"featureType":"road.geometry","stylers":[{"color":"#111318"}]},
      {"featureType":"road.local","elementType":"geometry","stylers":[{"color":"#242834"}]},
      {"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#3e4554"}]},
      {"featureType":"road.highway","elementType":"geometry.stroke","stylers":[{"color":"#0b0d11"}]},
      {"featureType":"road.highway","elementType":"labels.text.fill","stylers":[{"color":"#f8fafc"}]},
      {"featureType":"transit","elementType":"geometry","stylers":[{"color":"#191c24"}]},
      {"featureType":"water","elementType":"geometry","stylers":[{"color":"#132226"}]}
    ]
    """

    fun warmDaylight(): MapStyleOptions = MapStyleOptions(WARM_DAYLIGHT_JSON)
    fun darkNight(): MapStyleOptions = MapStyleOptions(NIGHT_STYLE_JSON)
}
