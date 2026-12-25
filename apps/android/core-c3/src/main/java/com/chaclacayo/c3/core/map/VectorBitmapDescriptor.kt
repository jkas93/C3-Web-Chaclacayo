package com.chaclacayo.c3.core.map

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.annotation.DrawableRes
import androidx.core.content.ContextCompat
import com.google.android.gms.maps.model.BitmapDescriptor
import com.google.android.gms.maps.model.BitmapDescriptorFactory

/** Renders a vector or raster drawable into a density-aware BitmapDescriptor using dp dimensions. */
object VectorBitmapDescriptor {
    fun fromDrawable(context: Context, @DrawableRes drawableResId: Int, sizeDp: Int = 44): BitmapDescriptor {
        val drawable = requireNotNull(ContextCompat.getDrawable(context, drawableResId)) {
            "Drawable resource $drawableResId not found"
        }
        val density = context.resources.displayMetrics.density
        val sizePx = (sizeDp * density).toInt().coerceAtLeast(1)
        val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        drawable.setBounds(0, 0, sizePx, sizePx)
        drawable.draw(canvas)
        return BitmapDescriptorFactory.fromBitmap(bitmap)
    }
}
