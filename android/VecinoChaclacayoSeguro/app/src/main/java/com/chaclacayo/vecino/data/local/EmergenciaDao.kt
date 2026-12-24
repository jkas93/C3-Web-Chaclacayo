package com.chaclacayo.vecino.data.local

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.chaclacayo.vecino.data.model.Emergencia
import kotlinx.coroutines.flow.Flow

@Dao
interface EmergenciaDao {
    @Query("SELECT * FROM emergencias ORDER BY timestampMs DESC")
    fun getAllEmergencias(): Flow<List<Emergencia>>

    // Bandeja de salida: solo alertas creadas localmente que aún pueden estar
    // pendientes de su primera carga. El historial remoto nunca se reenvía.
    @Query("SELECT * FROM emergencias WHERE estado IN ('PENDIENTE', 'COACCION')")
    suspend fun getPendingOutbox(): List<Emergencia>

    @Query("SELECT EXISTS(SELECT 1 FROM emergencias WHERE estado IN ('PENDIENTE', 'COACCION') LIMIT 1)")
    suspend fun hasPendingOutbox(): Boolean

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEmergencia(emergencia: Emergencia)

    @Delete
    suspend fun delete(emergencia: Emergencia)

    @Query("DELETE FROM emergencias WHERE id = :id")
    suspend fun deleteById(id: String)
}
