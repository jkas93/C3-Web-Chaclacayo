package com.chaclacayo.patrullaje.ui.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import com.google.android.gms.maps.model.BitmapDescriptor
import com.google.android.gms.maps.model.BitmapDescriptorFactory

/**
 * Genera marcadores personalizados para el mapa táctico:
 * - Patrullero: Escudo de policía azul con estrella
 * - Emergencia SOS: Círculo rojo con texto "SOS"
 */
object MapMarkers {

    /**
     * Marcador de patrullero — Escudo policial azul con estrella ⭐
     */
    fun createPatrulleroMarker(): BitmapDescriptor {
        val size = 120
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Sombra exterior
        val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(60, 0, 0, 0)
            style = Paint.Style.FILL
        }
        canvas.drawCircle(size / 2f, size / 2f + 4f, size / 2f - 2f, shadowPaint)

        // Círculo de fondo azul oscuro
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#0D47A1") // Azul policía
            style = Paint.Style.FILL
        }
        canvas.drawCircle(size / 2f, size / 2f, size / 2f - 6f, bgPaint)

        // Borde dorado
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#FFD700") // Dorado
            style = Paint.Style.STROKE
            strokeWidth = 4f
        }
        canvas.drawCircle(size / 2f, size / 2f, size / 2f - 8f, borderPaint)

        // Estrella de policía (5 puntas)
        val starPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#FFD700")
            style = Paint.Style.FILL
        }
        val starPath = createStarPath(size / 2f, size / 2f - 2f, 30f, 14f, 5)
        canvas.drawPath(starPath, starPaint)

        // Texto "P" en el centro de la estrella
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#0D47A1")
            textSize = 24f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("P", size / 2f, size / 2f + 6f, textPaint)

        return BitmapDescriptorFactory.fromBitmap(bitmap)
    }

    /**
     * Marcador de emergencia diferenciado por servicio y coacción.
     */
    fun createEmergenciaMarker(tipo: String, isCoaccion: Boolean): BitmapDescriptor {
        val size = 124
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val (coreHex, badgeLabel) = when {
            isCoaccion -> "#6D28D9" to "!"
            tipo == "SALUD" -> "#0F8B8D" to "+"
            tipo == "BOMBEROS" -> "#E56A1C" to "B"
            else -> "#D92D3C" to "SOS"
        }
        val coreColor = Color.parseColor(coreHex)

        val haloPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = coreColor
            alpha = 72
            style = Paint.Style.FILL
        }
        canvas.drawCircle(size / 2f, size / 2f, size / 2f - 2f, haloPaint)

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = coreColor
            style = Paint.Style.FILL
        }
        canvas.drawCircle(size / 2f, size / 2f, size / 2f - 14f, bgPaint)

        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            style = Paint.Style.STROKE
            strokeWidth = 4f
        }
        canvas.drawCircle(size / 2f, size / 2f, size / 2f - 14f, borderPaint)

        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = if (badgeLabel.length == 1) 42f else 30f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        val baseline = size / 2f - (textPaint.descent() + textPaint.ascent()) / 2f
        canvas.drawText(badgeLabel, size / 2f, baseline, textPaint)

        return BitmapDescriptorFactory.fromBitmap(bitmap)
    }

    /**
     * Marcador de emergencia SOS genérico (delegado por compatibilidad).
     */
    fun createSOSMarker(): BitmapDescriptor = createEmergenciaMarker("POLICIA", isCoaccion = false)

    /**
     * Crea el path de una estrella de N puntas.
     */
    private fun createStarPath(
        cx: Float, cy: Float,
        outerRadius: Float, innerRadius: Float,
        points: Int
    ): Path {
        val path = Path()
        val angle = Math.PI / points
        for (i in 0 until points * 2) {
            val r = if (i % 2 == 0) outerRadius else innerRadius
            val x = cx + (r * Math.sin(i * angle)).toFloat()
            val y = cy - (r * Math.cos(i * angle)).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        return path
    }
}
