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

        if (com.google.firebase.auth.FirebaseAuth.getInstance().currentUser == null) return

        val emergenciaId = message.data["emergenciaId"]
        val isCoaccion = message.data["coaccion"] == "true"
        val tipo = message.data["tipo"] ?: "SOS"

        val title = if (isCoaccion) "ALERTA SILENCIOSA DE COACCIÓN" else "NUEVA EMERGENCIA"
        val body = if (isCoaccion) "Proceda con sigilo absoluto (sin sirena)." else "Emergencia tipo $tipo"

        if (!emergenciaId.isNullOrBlank()) {
            if (isCoaccion) {
                AlarmService.stopAlarm(this)
            } else {
                val lat = message.data["latitud"]?.toDoubleOrNull()
                val lng = message.data["longitud"]?.toDoubleOrNull()
                AlarmService.startAlarm(this, emergenciaId, lat, lng)
            }
        }

        showNotification(title, body, emergenciaId, isCoaccion)
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val uid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid ?: return
        com.google.firebase.firestore.FirebaseFirestore.getInstance()
            .collection("patrulleros")
            .document(uid)
            .update("tokenFCM", token)
            .addOnFailureListener { it.printStackTrace() }
    }

    private fun showNotification(title: String, message: String, emergenciaId: String?, isCoaccion: Boolean) {
        val channelId = if (isCoaccion) "emergencias_sigilo_channel" else "emergencias_info_channel"
        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                if (isCoaccion) "Alertas Silenciosas Coacción" else "Emergencias Info",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = if (isCoaccion) {
                    "Notificaciones tácticas silenciosas para emergencias bajo coacción"
                } else {
                    "Notificaciones informativas de emergencia"
                }
                if (isCoaccion) {
                    setSound(null, null)
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 120, 80, 120)
                } else {
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 500, 200, 500, 200, 500)
                }
            }
            notificationManager.createNotificationChannel(channel)
        }

        val contentIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_EMERGENCIA_ID, emergenciaId)
            putExtra(MainActivity.EXTRA_COACCION, isCoaccion)
        }

        val contentPendingIntent = PendingIntent.getActivity(
            this, if (isCoaccion) 2 else 1, contentIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(message)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(if (isCoaccion) NotificationCompat.CATEGORY_MESSAGE else NotificationCompat.CATEGORY_ALARM)
            .setSilent(isCoaccion)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent)

        notificationManager.notify(System.currentTimeMillis().toInt(), builder.build())
    }
}
