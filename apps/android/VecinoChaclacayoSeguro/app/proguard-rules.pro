# Add project specific ProGuard rules here.
# Firebase
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.chaclacayo.vecino.data.model.** { *; }

# Room
-keep class * extends androidx.room.RoomDatabase
-dontwarn androidx.room.paging.**
-keep class androidx.room.** { *; }

# Firestore
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**

# Compose
-dontwarn androidx.compose.**

# Security (EncryptedSharedPreferences)
-keep class androidx.security.** { *; }
-keep class com.google.crypto.tink.** { *; }
-dontwarn androidx.security.**
-dontwarn com.google.crypto.tink.**

# Coroutines & Hilt
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}
-keep class androidx.hilt.work.** { *; }