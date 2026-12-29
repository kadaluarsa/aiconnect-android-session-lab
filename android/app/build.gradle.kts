import java.net.URI

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
val labUrl = providers.gradleProperty("labUrl").orElse("http://localhost:4173/").get()
val parsed = URI(labUrl)
require((parsed.scheme == "https" || (parsed.scheme == "http" && parsed.host == "localhost"))
    && parsed.host != null && parsed.userInfo == null && parsed.rawQuery == null
    && parsed.rawFragment == null && (parsed.path.isEmpty() || parsed.path == "/")) {
    "labUrl must be an HTTPS origin root or http://localhost root for adb reverse"
}
android {
    namespace = "io.sessionlab.host"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.sessionlab.host"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("String", "LAB_URL", "\"" + labUrl + "\"")
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation("androidx.browser:browser:1.8.0")
    testImplementation("junit:junit:4.13.2")
}
