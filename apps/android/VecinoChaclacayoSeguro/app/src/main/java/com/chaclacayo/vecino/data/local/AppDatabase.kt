package com.chaclacayo.vecino.data.local

import androidx.room.Database
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import com.chaclacayo.vecino.data.model.Emergencia

// C4: Versión 2 con migración para nuevos campos de ubicación actual
val MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE emergencias ADD COLUMN latitudActual REAL")
        db.execSQL("ALTER TABLE emergencias ADD COLUMN longitudActual REAL")
    }
}

// U4: Versión 3 con migración para campos de identidad legibles
val MIGRATION_2_3 = object : Migration(2, 3) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE emergencias ADD COLUMN vecinoDni TEXT NOT NULL DEFAULT ''")
        db.execSQL("ALTER TABLE emergencias ADD COLUMN vecinoNombre TEXT NOT NULL DEFAULT ''")
    }
}

val MIGRATION_3_4 = object : Migration(3, 4) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE emergencias ADD COLUMN patrullaApoyoId TEXT")
    }
}

// V2: La ausencia de GPS se representa explícitamente, nunca con 0,0 remoto.
val MIGRATION_4_5 = object : Migration(4, 5) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE emergencias ADD COLUMN ubicacionDisponible INTEGER NOT NULL DEFAULT 1")
    }
}

val MIGRATION_5_6 = object : Migration(5, 6) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE emergencias ADD COLUMN esCoaccion INTEGER NOT NULL DEFAULT 0")
    }
}

@Database(entities = [Emergencia::class], version = 6, exportSchema = true)
abstract class AppDatabase : RoomDatabase() {
    abstract fun emergenciaDao(): EmergenciaDao
}
