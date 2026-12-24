package com.chaclacayo.patrullaje.di

import android.content.Context
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.data.remote.FirestoreService
import com.chaclacayo.patrullaje.data.repository.PatrullajeRepository
import com.google.firebase.database.FirebaseDatabase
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
    fun provideFirebaseFirestore(): FirebaseFirestore {
        return FirebaseFirestore.getInstance()
    }

    @Provides
    @Singleton
    fun provideFirebaseDatabase(): FirebaseDatabase {
        return FirebaseDatabase.getInstance()
    }

    @Provides
    @Singleton
    fun provideFirebaseFunctions(): FirebaseFunctions {
        return FirebaseFunctions.getInstance()
    }

    @Provides
    @Singleton
    fun provideAuthService(@ApplicationContext context: Context): AuthService {
        return AuthService(context)
    }

    @Provides
    @Singleton
    fun provideFirestoreService(
        firestore: FirebaseFirestore,
        database: FirebaseDatabase,
        functions: FirebaseFunctions
    ): FirestoreService {
        return FirestoreService(firestore, database, functions)
    }

    @Provides
    @Singleton
    fun providePatrullajeRepository(
        authService: AuthService,
        firestoreService: FirestoreService
    ): PatrullajeRepository {
        return PatrullajeRepository(authService, firestoreService)
    }

    @Provides
    @Singleton
    fun provideFirebaseStorage(): FirebaseStorage {
        return FirebaseStorage.getInstance()
    }
}
