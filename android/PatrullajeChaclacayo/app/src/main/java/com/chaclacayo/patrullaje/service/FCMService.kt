package com.chaclacayo.patrullaje.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.chaclacayo.patrullaje.MainActivity
import com.chaclacayo.patrullaje.R
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

// L3: FCM con deep-link al detalle de emergencia
class FCMService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        
        // El Cloud Function manda un payload de solo DATA para bypass de background
        val emergenciaId = message.data["emergenciaId"]
        val isCoaccion = message.data["coaccion"] == "true"
        val tipo = message.data["tipo"] ?: "SOS"
        
        val title = if (isCoaccion) "ALERTA DE COACCIÓN" else "NUEVA EMERGENCIA"
        val body = if (isCoaccion) "Proceda con sigilo absoluto." else "Emergencia tipo $tipo"

        // 1. DISPARAR ALARMA SONORA VÍA FOREGROUND SERVICE Y RUTEO
        //    startForegroundService() está permitido desde background cuando se recibe FCM
        if (emergenciaId != null) {
            val lat = message.data["latitud"]?.toDoubleOrNull()
            val lng = message.data["longitud"]?.toDoubleOrNull()
            AlarmService.startAlarm(this, emergenciaId, lat, lng)
        }

        // 2. NOTIFICACIÓN VISUAL de respaldo (por si el usuario la ve en el shade)
        showNotification(title, body, emergenciaId)
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
        if (uid != null) {
            val db = com.google.firebase.firestore.FirebaseFirestore.getInstance()
            db.collection("patrulleros").document(uid).update("tokenFCM", token)
        }
    }

    private fun showNotification(title: String, message: String, emergenciaId: String?) {
        val channelId = "emergencias_info_channel"
        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Emergencias Info",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notificaciones informativas de emergencia"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 500, 200, 500, 200, 500)
            }
            notificationManager.createNotificationChannel(channel)
        }

        // Intent para abrir la app con deep-link al detalle (SINGLE_TOP, no CLEAR_TASK)
        val contentIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_EMERGENCIA_ID, emergenciaId)
        }

        val contentPendingIntent = PendingIntent.getActivity(
            this, 1, contentIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // Notificación sin sonido propio — el sonido lo maneja AlarmService
        val builder = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(message)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent)

        notificationManager.notify(System.currentTimeMillis().toInt(), builder.build())
    }
}
