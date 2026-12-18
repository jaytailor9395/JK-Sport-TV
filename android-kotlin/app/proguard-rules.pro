# Full R8 Obfuscation, Class Repackaging, Resource Shrinking & Log Stripping
-optimizationpasses 5
-allowaccessmodification
-overloadaggressively
-repackageclasses 'o'
-renamesourcefileattribute SourceFile
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Strip all Android Log & debug print statements from Release APK
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
    public static int wtf(...);
}
-assumenosideeffects class kotlin.io.ConsoleKt {
    public static void println(...);
    public static void print(...);
}

# Keep Entry Point Activity
-keep public class com.jksporttv.nativeapp.MainActivity { *; }

# Keep AndroidX / Media3 / ExoPlayer runtime reflection targets
-keep class androidx.media3.** { *; }
-dontwarn androidx.media3.**

# Keep OkHttp / Okio / Security Crypto rules
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-keep class androidx.security.crypto.** { *; }
-keep class com.google.crypto.tink.** { *; }
-dontwarn com.google.crypto.tink.**
-keep class androidx.biometric.** { *; }
-dontwarn androidx.biometric.**
