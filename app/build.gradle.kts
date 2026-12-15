plugins {
    id("com.android.application")
}

// Each GitHub build gets a higher version number, so a new APK installs over the old one.
val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "0").toInt()

android {
    namespace = "ai.leanchest.coach"
    compileSdk = 35

    defaultConfig {
        applicationId = "ai.leanchest.coach"
        minSdk = 26
        targetSdk = 35
        versionCode = 100 + runNumber
        versionName = "1.1.$runNumber"
    }

    signingConfigs {
        // A fixed key kept in the repo (the standard Android debug password), so every build,
        // on GitHub or on your PC, has the same signature. Android only installs an update over
        // the old app, keeping its data, when the signatures match.
        // For the Play Store, make a private release key and keep it out of the repo.
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
// No external libraries: the app uses only the Android framework.
