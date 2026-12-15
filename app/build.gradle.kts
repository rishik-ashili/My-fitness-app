plugins {
    id("com.android.application")
}

android {
    namespace = "ai.leanchest.coach"
    compileSdk = 35

    defaultConfig {
        applicationId = "ai.leanchest.coach"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Signed with the debug key so the APK installs straight away on your own phone.
            // For the Play Store, create your own keystore and signingConfig.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
// No external libraries: the app uses only the Android framework.
