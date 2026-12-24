package com.chaclacayo.vecino.service

import android.content.Context
import android.net.Uri
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.storage.FirebaseStorage
import com.google.firebase.storage.StorageException
import com.google.firebase.storage.StorageMetadata
import kotlinx.coroutines.tasks.await
import java.io.File
import java.util.concurrent.TimeUnit

/**
 * Bandeja de salida durable para evidencia de audio.
 *
 * WorkManager conserva el trabajo y reintenta con backoff cuando la red o
 * Firebase Storage no están disponibles. El archivo solo se elimina después
 * de que Storage confirme la carga y Firestore registre la URL principal.
 */
class AudioUploadWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val emergenciaId = inputData.getString(KEY_EMERGENCIA_ID)?.trim().orEmpty()
        val filePath = inputData.getString(KEY_FILE_PATH)?.trim().orEmpty()
        val isPrimary = inputData.getBoolean(KEY_IS_PRIMARY, false)

        if (emergenciaId.isEmpty() || filePath.isEmpty()) return Result.failure()

        val file = File(filePath)
        if (!file.exists()) return Result.success()

        return try {
            // Si el token debug/Play Integrity fue habilitado después de un
            // primer intento fallido, no reutilizar un token negativo en caché.
            FirebaseAppCheck.getInstance().getAppCheckToken(true).await()

            val reference = FirebaseStorage.getInstance().reference
                .child("emergencias_audio/$emergenciaId/${file.name}")
            val metadata = StorageMetadata.Builder()
                .setContentType("audio/ogg")
                .setCustomMetadata("emergenciaId", emergenciaId)
                .build()

            // La evidencia es inmutable. Si el proceso murió luego de subirla,
            // el nuevo put recibe 403; en ese caso la lectura de downloadUrl
            // discrimina entre "ya existe" y una denegación real de acceso.
            val downloadUrl = try {
                reference.putFile(Uri.fromFile(file), metadata).await()
                reference.downloadUrl.await().toString()
            } catch (uploadException: StorageException) {
                if (uploadException.errorCode != StorageException.ERROR_NOT_AUTHORIZED) {
                    throw uploadException
                }
                try {
                    reference.downloadUrl.await().toString()
                } catch (_: Exception) {
                    throw uploadException
                }
            }

            if (isPrimary) {
                FirebaseFirestore.getInstance()
                    .collection("emergencias")
                    .document(emergenciaId)
                    .update("audioUrl", downloadUrl)
                    .await()
            }

            if (!file.delete()) {
                file.deleteOnExit()
            }
            Result.success()
        } catch (exception: Exception) {
            exception.printStackTrace()
            Result.retry()
        }
    }

    companion object {
        const val OUTBOX_DIRECTORY = "emergency_audio_outbox"
        const val KEY_EMERGENCIA_ID = "emergencia_id"
        const val KEY_FILE_PATH = "file_path"
        const val KEY_IS_PRIMARY = "is_primary"

        private val FILE_PATTERN = Regex(
            "^sos_audio_([0-9a-fA-F-]{36})(?:_part[0-9]+)?[.]ogg$"
        )

        fun enqueue(
            context: Context,
            emergenciaId: String,
            file: File,
            isPrimarySegment: Boolean,
            existingWorkPolicy: ExistingWorkPolicy = ExistingWorkPolicy.KEEP
        ) {
            val input = Data.Builder()
                .putString(KEY_EMERGENCIA_ID, emergenciaId)
                .putString(KEY_FILE_PATH, file.absolutePath)
                .putBoolean(KEY_IS_PRIMARY, isPrimarySegment)
                .build()
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val request = OneTimeWorkRequestBuilder<AudioUploadWorker>()
                .setInputData(input)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context).enqueueUniqueWork(
                "audio-upload-$emergenciaId-${file.name}",
                existingWorkPolicy,
                request
            )
        }

        fun recoverPending(context: Context) {
            val outbox = File(context.filesDir, OUTBOX_DIRECTORY)
            outbox.listFiles()
                ?.filter { it.isFile }
                ?.forEach { file ->
                    val match = FILE_PATTERN.matchEntire(file.name) ?: return@forEach
                    val emergenciaId = match.groupValues[1]
                    enqueue(
                        context = context,
                        emergenciaId = emergenciaId,
                        file = file,
                        isPrimarySegment = !file.name.contains("_part"),
                        existingWorkPolicy = ExistingWorkPolicy.REPLACE
                    )
                }
        }
    }
}
