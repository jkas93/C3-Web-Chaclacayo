package com.chaclacayo.vecino.data.location

import android.annotation.SuppressLint
import android.content.Context
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

class LocationHelper(context: Context) {
    private val fusedLocationClient = LocationServices.getFusedLocationProviderClient(context)

    @SuppressLint("MissingPermission")
    suspend fun getCurrentLocation(): Pair<Double, Double>? {
        return try {
            // Intento 1: Obtener última ubicación conocida instantánea (menos de 5 min)
            val lastLocation = fusedLocationClient.lastLocation.await()
            if (lastLocation != null && System.currentTimeMillis() - lastLocation.time < 5 * 60 * 1000) {
                return Pair(lastLocation.latitude, lastLocation.longitude)
            }

            // Intento 2: Ubicación fresca con un timeout máximo de 3 segundos
            val location = withTimeoutOrNull(3000L) {
                fusedLocationClient.getCurrentLocation(
                    Priority.PRIORITY_BALANCED_POWER_ACCURACY,
                    CancellationTokenSource().token
                ).await()
            }

            if (location != null) {
                Pair(location.latitude, location.longitude)
            } else if (lastLocation != null) {
                // Fallback a lastLocation si timeout
                Pair(lastLocation.latitude, lastLocation.longitude)
            } else {
                null
            }
        } catch (e: Exception) {
            null
        }
    }
}
