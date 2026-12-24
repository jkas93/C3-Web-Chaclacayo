package com.chaclacayo.patrullaje.ui.map

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.runtime.*
import androidx.compose.ui.geometry.Offset
import com.google.android.gms.maps.model.BitmapDescriptor
import com.google.android.gms.maps.model.LatLng
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState

@Composable
fun AnimatedVehicleMarker(
    position: LatLng,
    timestamp: Long,
    heading: Float?,
    route: List<LatLng>,
    icon: BitmapDescriptor,
    title: String,
    iconOffset: Float = 180f,
    fresh: Boolean = true
) {
    val marker = remember { MarkerState(position = position) }
    var rotation by remember { mutableStateOf(heading ?: 0f) }
    var previousTime by remember { mutableStateOf(0L) }
    var previousRoute by remember { mutableStateOf(emptyList<RoadPoint>()) }
    val currentRoute by rememberUpdatedState(route)
    LaunchedEffect(position, timestamp) {
        if (timestamp > 0 && timestamp < previousTime) return@LaunchedEffect
        val from = RoadPoint(marker.position.latitude, marker.position.longitude)
        val to = RoadPoint(position.latitude, position.longitude)
        val road = currentRoute.map { RoadPoint(it.latitude, it.longitude) }
        var path = VehicleMotion.path(from, to, previousRoute, heading)
        if (path == listOf(from, to)) path = VehicleMotion.path(from, to, road, heading)
        val interval = timestamp - previousTime
        val first = previousTime == 0L
        previousTime = timestamp
        previousRoute = road
        if (first || interval > 15_000 || !fresh || VehicleMotion.distance(from, to) > 250) {
            marker.position = position
            heading?.let { rotation = it }
        } else if (VehicleMotion.distance(from, to) >= 1) {
            val duration = interval.coerceIn(500, 2_000).toInt()
            var lastFraction = 0f
            animate(0f, 1f, animationSpec = tween(duration, easing = LinearEasing)) { fraction, _ ->
                val (point, direction) = VehicleMotion.sample(path, fraction)
                marker.position = LatLng(point.lat, point.lng)
                // Shortest turn (359° to 1° is 2°, not a full spin).
                val smoothing = ((fraction - lastFraction) * duration / 180f).coerceIn(0f, 1f)
                rotation += VehicleMotion.angleDelta(rotation, direction) * smoothing
                lastFraction = fraction
            }
        }
    }
    Marker(
        state = marker, title = title, icon = icon, flat = true,
        anchor = Offset(0.5f, 0.5f), rotation = rotation + iconOffset,
        alpha = if (fresh) 1f else 0.5f
    )
}
