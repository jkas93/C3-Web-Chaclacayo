package com.chaclacayo.patrullaje.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.chaclacayo.patrullaje.MainActivity
import com.chaclacayo.patrullaje.R

/**
 * Foreground Service dedicado a reproducir la alarma sonora de emergencia.
 *
 * Garantiza que la alarma suene independientemente del estado de la Activity:
 * - App en primer plano, background, pantalla apagada, o app matada.
 * - Usa AudioAttributes.USAGE_ALARM para bypass de modo silencio/DND.
 * - La notificación incluye Full-Screen Intent para despertar la pantalla
 *   y abrir la app automáticamente con deep-link al detalle.
 * - La alarma suena en loop hasta que se llame stopAlarm() desde DetalleEmergenciaScreen.
 */
class AlarmService : Service() {

    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var previousAlarmVolume: Int? = null

    companion object {
        private const val CHANNEL_ID = "emergencias_alarma_channel"
        private const val NOTIFICATION_ID = 9999

        /** ID de la emergencia activa que disparó la alarma. */
        @Volatile
        var activeEmergenciaId: String? = null
            private set

        /**
         * Inicia el servicio de alarma con el ID de emergencia y ruteo opcional.
         * Puede llamarse desde cualquier contexto (Service, Activity, etc.)
         */
        fun startAlarm(context: Context, emergenciaId: String, lat: Double? = null, lng: Double? = null) {
            if (emergenciaId.isBlank()) return
            if (activeEmergenciaId == emergenciaId) return
            activeEmergenciaId = emergenciaId
            val intent = Intent(context, AlarmService::class.java).apply {
                putExtra("EMERGENCIA_ID", emergenciaId)
                if (lat != null) putExtra("LAT", lat)
                if (lng != null) putExtra("LNG", lng)
            }
            ContextCompat.startForegroundService(context, intent)
        }

        /** Detiene el servicio y silencia la alarma. */
        fun stopAlarm(context: Context) {
            activeEmergenciaId = null
            context.stopService(Intent(context, AlarmService::class.java))
        }

        /** Verifica si la alarma está activa para una emergencia puntual. */
        fun isActiveFor(emergenciaId: String): Boolean = activeEmergenciaId == emergenciaId

        /** Verifica si la alarma está activa. */
        fun isActive(): Boolean = activeEmergenciaId != null
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val emergenciaId = intent?.getStringExtra("EMERGENCIA_ID") ?: ""
        val lat = intent?.getDoubleExtra("LAT", Double.NaN)?.takeIf { !it.isNaN() }
        val lng = intent?.getDoubleExtra("LNG", Double.NaN)?.takeIf { !it.isNaN() }

        if (emergenciaId == activeEmergenciaId && mediaPlayer?.isPlaying == true) {
            return START_STICKY
        }

        activeEmergenciaId = emergenciaId

        acquireWakeLock()

        startForeground(NOTIFICATION_ID, createAlarmNotification(emergenciaId, lat, lng))
        startAlarmSound()

        return START_NOT_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        stopAlarmSound()
        releaseWakeLock()
        activeEmergenciaId = null
    }

    override fun onBind(intent: Intent?): IBinder? = null

    // ── Sonido de Alarma ─────────────────────────────────────────────────

    private fun startAlarmSound() {
        stopAlarmSound()
        try {
            val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            if (previousAlarmVolume == null) {
                previousAlarmVolume = audioManager.getStreamVolume(AudioManager.STREAM_ALARM)
            }
            val maxVolume = audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            audioManager.setStreamVolume(AudioManager.STREAM_ALARM, maxVolume, 0)

            val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)

            val audioAttributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()

            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(audioAttributes)
                setDataSource(this@AlarmService, alarmUri)
                isLooping = true
                prepare()
                start()
            }
        } catch (e: Exception) {
            e.printStackTrace()
            // Fallback con MediaPlayer.create
            try {
                val fallbackUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                mediaPlayer = MediaPlayer.create(this, fallbackUri)?.apply {
                    isLooping = true
                    start()
                }
            } catch (e2: Exception) {
                e2.printStackTrace()
            }
        }
    }

    private fun stopAlarmSound() {
        try {
            mediaPlayer?.let {
                if (it.isPlaying) it.stop()
                it.release()
            }
            mediaPlayer = null
        } catch (e: Exception) {
            e.printStackTrace()
        }
        previousAlarmVolume?.let { original ->
            runCatching {
                val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                audioManager.setStreamVolume(AudioManager.STREAM_ALARM, original, 0)
            }
            previousAlarmVolume = null
        }
    }

    // ── WakeLock ──────────────────────────────────────────────────────────

    private fun acquireWakeLock() {
        releaseWakeLock()
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "PatrullajeChaclacayo:AlarmWakeLock"
        ).apply {
            acquire(5 * 60 * 1000L) // Timeout de seguridad: 5 minutos
        }
    }

    private fun releaseWakeLock() {
        try {
            wakeLock?.let {
                if (it.isHeld) it.release()
            }
            wakeLock = null
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // ── Notificación ─────────────────────────────────────────────────────

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Alarmas de Emergencia",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alarmas sonoras para emergencias asignadas al patrullero"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 500, 200, 500, 200, 500)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setBypassDnd(true)
                // No setSound — el sonido lo controla el MediaPlayer del servicio
                // para tener control total sobre loop y stop
            }
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
        }
    }

    private fun createAlarmNotification(emergenciaId: String, lat: Double?, lng: Double?): Notification {
        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_EMERGENCIA_ID, emergenciaId)
        }

        val fullScreenPendingIntent = PendingIntent.getActivity(
            this, 0, openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("EMERGENCIA ASIGNADA")
            .setContentText("Abra la app y entre al detalle para atender")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(false)
            .setOngoing(true)
            .setFullScreenIntent(fullScreenPendingIntent, true)
            .setContentIntent(fullScreenPendingIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

        if (lat != null && lng != null) {
            val navUri = Uri.parse("google.navigation:q=$lat,$lng&mode=d")
            val navIntent = Intent(Intent.ACTION_VIEW, navUri).apply {
                setPackage("com.google.android.apps.maps")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            val navPendingIntent = PendingIntent.getActivity(
                this, 2, navIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            builder.addAction(0, "Abrir ruta GPS", navPendingIntent)
        }

        return builder.build()
    }
}
