package com.chaclacayo.c3.core.map

import kotlin.math.*

data class RoadPoint(val lat: Double, val lng: Double)

/** Local geometry for short urban movements; never extrapolates beyond received GPS. */
object VehicleMotion {
    fun distance(a: RoadPoint, b: RoadPoint): Double {
        val y = Math.toRadians(b.lat - a.lat)
        val x = Math.toRadians(b.lng - a.lng) * cos(Math.toRadians((a.lat + b.lat) / 2))
        return hypot(x, y) * 6_371_000
    }

    fun bearing(a: RoadPoint, b: RoadPoint): Float =
        ((Math.toDegrees(atan2((b.lng - a.lng) * cos(Math.toRadians(a.lat)), b.lat - a.lat)) + 360) % 360).toFloat()

    fun angleDelta(from: Float, to: Float): Float = (((to - from) % 360 + 540) % 360) - 180

    private data class Projection(val point: RoadPoint, val segment: Int, val fraction: Double, val error: Double)

    private fun project(point: RoadPoint, route: List<RoadPoint>): Projection? =
        route.zipWithNext().mapIndexed { index, (a, b) ->
            val scale = cos(Math.toRadians(point.lat))
            val dx = (b.lng - a.lng) * scale
            val dy = b.lat - a.lat
            val length2 = dx * dx + dy * dy
            val t = if (length2 == 0.0) 0.0 else
                (((point.lng - a.lng) * scale * dx + (point.lat - a.lat) * dy) / length2).coerceIn(0.0, 1.0)
            val projected = RoadPoint(a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t)
            Projection(projected, index, t, distance(point, projected))
        }.minByOrNull { it.error }

    /** Snap only to a nearby, forward route segment; keep corner vertices in the animation. */
    fun path(from: RoadPoint, to: RoadPoint, route: List<RoadPoint>, heading: Float?): List<RoadPoint> {
        val fallback = listOf(from, to)
        if (distance(from, to) < 2 || distance(from, to) > 250) return fallback
        val start = project(from, route) ?: return fallback
        val end = project(to, route) ?: return fallback
        if (start.error > 18 || end.error > 18) return fallback
        if (end.segment + end.fraction < start.segment + start.fraction) return fallback
        val endHeading = bearing(route[end.segment], route[end.segment + 1])
        val startHeading = bearing(route[start.segment], route[start.segment + 1])
        val headingError = if (end.segment > start.segment) {
            minOf(abs(angleDelta(endHeading, heading ?: 0f)), abs(angleDelta(startHeading, heading ?: 0f)))
        } else {
            abs(angleDelta(endHeading, heading ?: 0f))
        }
        if (heading != null && headingError > 70f) return fallback
        val points = buildList {
            add(from)
            add(start.point)
            for (i in start.segment + 1..end.segment) add(route[i])
            add(end.point)
        }.distinct()
        val length = points.zipWithNext().sumOf { (a, b) -> distance(a, b) }
        return if (length <= distance(from, to) * 2 + 25 && points.size > 1) points else fallback
    }

    fun sample(path: List<RoadPoint>, fraction: Float): Pair<RoadPoint, Float> {
        val lengths = path.zipWithNext().map { (a, b) -> distance(a, b) }
        var remaining = lengths.sum() * fraction.coerceIn(0f, 1f)
        for (i in lengths.indices) {
            if (remaining <= lengths[i] || i == lengths.lastIndex) {
                val a = path[i]
                val b = path[i + 1]
                val t = if (lengths[i] < 0.001) 1.0 else (remaining / lengths[i]).coerceIn(0.0, 1.0)
                return RoadPoint(a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t) to bearing(a, b)
            }
            remaining -= lengths[i]
        }
        return path.last() to 0f
    }
}
