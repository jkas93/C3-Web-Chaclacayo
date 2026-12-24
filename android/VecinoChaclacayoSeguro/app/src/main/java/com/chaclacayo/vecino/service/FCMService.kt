package com.chaclacayo.vecino.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class FCMService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        
        val title = message.notification?.title ?: "Estado de Emergencia"
        val body = message.notification?.body ?: "Un patrullero va en camino"
        
        showNotification(title, body)
    }

    // S1: Guardar token pendiente si no hay sesión activa
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val dni = getLoggedDni()
        if (dni != null) {
            val db = FirebaseFirestore.getInstance()
            db.collection("usuarios").document(dni).update("tokenFCM", token)
        } else {
            // S1: Guardar token pendiente para sincronizar al próximo login
            savePendingToken(token)
        }
    }

    private fun getLoggedDni(): String? {
        return try {
            val masterKey = MasterKey.Builder(this)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            val prefs = EncryptedSharedPreferences.create(
                this,
                "vecino_secure_prefs",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
            prefs.getString("logged_dni", null)
        } catch (e: Exception) {
            // Fallback a prefs normales
            getSharedPreferences("vecino_prefs", android.content.Context.MODE_PRIVATE)
                .getString("logged_dni", null)
        }
    }

    // S1: Guardar token FCM pendiente para cuando el usuario haga login
    private fun savePendingToken(token: String) {
        try {
            val masterKey = MasterKey.Builder(this)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            val prefs = EncryptedSharedPreferences.create(
                this,
                "vecino_secure_prefs",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
            prefs.edit().putString("pending_fcm_token", token).apply()
        } catch (e: Exception) {
            getSharedPreferences("vecino_prefs", android.content.Context.MODE_PRIVATE)
                .edit().putString("pending_fcm_token", token).apply()
        }
    }

    private fun showNotification(title: String, message: String) {
        val channelId = "actualizaciones_channel"
        val notificationManager = getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = android.app.NotificationChannel(
                channelId,
                "Actualizaciones",
                android.app.NotificationManager.IMPORTANCE_DEFAULT,
            )
            notificationManager.createNotificationChannel(channel)
        }

        // Intent para abrir la app al tocar la notificación
        val openAppIntent = android.content.Intent(this, com.chaclacayo.vecino.MainActivity::class.java).apply {
            flags = android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = android.app.PendingIntent.getActivity(
            this, 0, openAppIntent,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(message)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        // ID único para cada notificación (evita sobreescritura)
        notificationManager.notify(System.currentTimeMillis().toInt(), builder.build())
    }
}
