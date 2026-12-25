package com.chaclacayo.vecino.di

import android.content.Context
import androidx.room.Room
import com.chaclacayo.vecino.data.local.AppDatabase
import com.chaclacayo.vecino.data.local.EmergenciaDao
import com.chaclacayo.vecino.data.local.MIGRATION_1_2
import com.chaclacayo.vecino.data.local.MIGRATION_2_3
import com.chaclacayo.vecino.data.local.MIGRATION_3_4
import com.chaclacayo.vecino.data.local.MIGRATION_4_5
import com.chaclacayo.vecino.data.local.MIGRATION_5_6
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.data.remote.FirestoreService
import com.chaclacayo.vecino.data.repository.EmergenciaRepository
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.functions.FirebaseFunctions
import com.google.firebase.storage.FirebaseStorage
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideAppDatabase(@ApplicationContext context: Context): AppDatabase {
        return Room.databaseBuilder(
            context,
            AppDatabase::class.java,
            "vecino_db"
        ).addMigrations(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4, MIGRATION_4_5, MIGRATION_5_6)
        .build()
    }

    @Provides
    fun provideEmergenciaDao(appDatabase: AppDatabase): EmergenciaDao {
        return appDatabase.emergenciaDao()
    }

    @Provides
    @Singleton
    fun provideFirebaseFirestore(): FirebaseFirestore {
        return FirebaseFirestore.getInstance()
    }

    @Provides
    @Singleton
    fun provideFirebaseFunctions(): FirebaseFunctions {
        return FirebaseFunctions.getInstance()
    }

    @Provides
    @Singleton
    fun provideFirestoreService(
        firestore: FirebaseFirestore,
        functions: FirebaseFunctions,
        authService: AuthService
    ): FirestoreService {
        return FirestoreService(firestore, functions, authService)
    }

    @Provides
    @Singleton
    fun provideAuthService(@ApplicationContext context: Context): AuthService {
        return AuthService(context)
    }

    @Provides
    @Singleton
    fun provideEmergenciaRepository(
        emergenciaDao: EmergenciaDao,
        firestoreService: FirestoreService
    ): EmergenciaRepository {
        return EmergenciaRepository(emergenciaDao, firestoreService)
    }

    @Provides
    @Singleton
    fun provideFirebaseStorage(): FirebaseStorage {
        return FirebaseStorage.getInstance()
    }
}
