package com.chaclacayo.vecino.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import android.content.pm.ServiceInfo
import java.io.File

// Evidencia inmediata: un único segmento breve de 10 segundos.
class AudioRecorderService : Service() {

    private var mediaRecorder: MediaRecorder? = null
    private var audioFile: File? = null
    private val CHANNEL_ID = "AudioRecorderChannel"
    private var isRecording = false
    private val handler = Handler(Looper.getMainLooper())

    // Segmentación preparada para ampliación futura; actualmente se captura
    // un solo segmento para reducir exposición y consumo.
    private var currentSegment = 1
    private val MAX_SEGMENTS = 1
    private val SEGMENT_DURATION_MS = 10000L // 10 segundos de audio rápido para evidencia inmediata
    private var emergenciaIdGlobal: String? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val emergenciaId = intent?.getStringExtra("EMERGENCIA_ID")
        if (emergenciaId == null) {
            stopSelf()
            return START_NOT_STICKY
        }

        emergenciaIdGlobal = emergenciaId
        currentSegment = 1
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            startForeground(1, createNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(1, createNotification())
        }
        startRecordingSegment(emergenciaId)
        return START_STICKY
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val serviceChannel = NotificationChannel(
                CHANNEL_ID,
                "Asistencia activa",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(serviceChannel)
        }
    }

    private fun createNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Vecino Seguro")
            .setContentText("Servicio de asistencia activo")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .build()
    }

    // Graba un segmento individual: OGG/OPUS en API 29+ y MPEG_4/AAC en API 24-28.
    private fun startRecordingSegment(emergenciaId: String) {
        val suffix = if (currentSegment > 1) "_part$currentSegment" else ""
        val outboxDirectory = File(filesDir, AudioUploadWorker.OUTBOX_DIRECTORY).apply { mkdirs() }
        val supportsOggOpus = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
        val ext = if (supportsOggOpus) "ogg" else "m4a"
        audioFile = File(outboxDirectory, "sos_audio_${emergenciaId}${suffix}.$ext")

        mediaRecorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            MediaRecorder(this)
        } else {
            @Suppress("DEPRECATION")
            MediaRecorder()
        }.apply {
            setAudioSource(MediaRecorder.AudioSource.MIC)
            if (supportsOggOpus) {
                setOutputFormat(MediaRecorder.OutputFormat.OGG)
                setAudioEncoder(MediaRecorder.AudioEncoder.OPUS)
            } else {
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            }
            setOutputFile(audioFile?.absolutePath)
            
            try {
                prepare()
                start()
                isRecording = true
                
                // Programar fin del segmento.
                handler.postDelayed({
                    if (isRecording) {
                        stopRecordingAndUpload(emergenciaId)
                    }
                }, SEGMENT_DURATION_MS)
                
            } catch (e: Exception) {
                e.printStackTrace()
                isRecording = false
                stopSelf()
            }
        }
    }

    private fun stopRecordingAndUpload(emergenciaId: String) {
        try {
            if (!isRecording) return
            isRecording = false
            
            mediaRecorder?.stop()
            mediaRecorder?.release()
            mediaRecorder = null
            
            audioFile?.let { file ->
                if (!file.exists()) {
                    checkNextSegmentOrStop(emergenciaId)
                    return
                }
                AudioUploadWorker.enqueue(
                    context = applicationContext,
                    emergenciaId = emergenciaId,
                    file = file,
                    isPrimarySegment = currentSegment == 1
                )
                checkNextSegmentOrStop(emergenciaId)
            } ?: checkNextSegmentOrStop(emergenciaId)
        } catch (e: Exception) {
            e.printStackTrace()
            checkNextSegmentOrStop(emergenciaId)
        }
    }

    // Iniciar el siguiente segmento configurado o detenerse.
    private fun checkNextSegmentOrStop(emergenciaId: String) {
        currentSegment++
        if (currentSegment <= MAX_SEGMENTS) {
            startRecordingSegment(emergenciaId)
        } else {
            stopSelf()
        }
    }
    
    override fun onDestroy() {
        super.onDestroy()
        isRecording = false
        handler.removeCallbacksAndMessages(null)
        try {
            mediaRecorder?.stop()
        } catch (_: Exception) { }
        mediaRecorder?.release()
        mediaRecorder = null
    }
}
