plugins {
    id "com.android.application"
    id "kotlin-android"
    id "dev.flutter.flutter-gradle-plugin"
}

android {
    namespace = "com.kanaku.erp.mobile"
    compileSdk = 34
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    defaultConfig {
        applicationId = "com.kanaku.erp.mobile"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        release {
            // Configure via android/key.properties or environment variables before Play Store release
            storeFile = file(System.getenv("KANAKU_KEYSTORE_PATH") ?: "release-keystore.jks")
            storePassword = System.getenv("KANAKU_KEYSTORE_PASSWORD") ?: ""
            keyAlias = System.getenv("KANAKU_KEY_ALIAS") ?: "kanaku"
            keyPassword = System.getenv("KANAKU_KEY_PASSWORD") ?: ""
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (file(System.getenv("KANAKU_KEYSTORE_PATH") ?: "release-keystore.jks").exists()) {
                signingConfig = signingConfigs.release
            }
        }
    }
}

flutter {
    source = "../.."
}
