package com.chaclacayo.c3.core.map

import com.google.android.gms.maps.model.LatLng

object PolylineDecoder {
    fun decode(encoded: String): List<LatLng> {
        if (encoded.isEmpty()) return emptyList()
        val points = ArrayList<LatLng>()
        var index = 0
        var lat = 0
        var lng = 0
        while (index < encoded.length) {
            var shift = 0
            var result = 0
            var b: Int
            do {
                if (index >= encoded.length || shift > 30) return emptyList()
                b = encoded[index++].code - 63
                result = result or ((b and 0x1f) shl shift)
                shift += 5
            } while (b >= 0x20)
            lat += if ((result and 1) != 0) (result shr 1).inv() else result shr 1

            shift = 0
            result = 0
            do {
                if (index >= encoded.length || shift > 30) return emptyList()
                b = encoded[index++].code - 63
                result = result or ((b and 0x1f) shl shift)
                shift += 5
            } while (b >= 0x20)
            lng += if ((result and 1) != 0) (result shr 1).inv() else result shr 1
            points.add(LatLng(lat / 1E5, lng / 1E5))
        }
        return points
    }
}
