# Add project specific ProGuard rules here.
# Firebase
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.chaclacayo.patrullaje.data.model.** { *; }

# Room
-keep class * extends androidx.room.RoomDatabase
-dontwarn androidx.room.paging.**

# Firestore
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**

# Compose
-dontwarn androidx.compose.**