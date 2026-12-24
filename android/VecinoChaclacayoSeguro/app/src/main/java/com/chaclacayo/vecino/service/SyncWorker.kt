package com.chaclacayo.vecino.service

import android.content.Context
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.chaclacayo.vecino.domain.usecase.SincronizarPendientesUseCase
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject

/**
 * Worker que se ejecuta periódicamente o cuando hay conexión disponible
 * para sincronizar emergencias pendientes guardadas en Room hacia Firestore.
 */
@HiltWorker
class SyncWorker @AssistedInject constructor(
    @Assisted appContext: Context,
    @Assisted workerParams: WorkerParameters,
    private val sincronizarPendientesUseCase: SincronizarPendientesUseCase
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        return try {
            if (sincronizarPendientesUseCase.execute()) Result.success() else Result.retry()
        } catch (e: Exception) {
            e.printStackTrace()
            Result.retry()
        }
    }
}
