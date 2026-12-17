import org.gradle.api.DefaultTask
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.tasks.InputFile
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// One setting for both the catalog and the face files, so a debug build can use a local server.
val releasesBase: String = (findProperty("watchface.releases") as String).let { if (it.endsWith("/")) it else "$it/" }

android {
    namespace = "io.github.arkazzae.watchface"
    compileSdk = 36

    defaultConfig {
        // Face packages are <applicationId>.watchfacepush.<face> and the validator token is made
        // for this exact id, so no suffix in any build type.
        applicationId = "io.github.arkazzae.watchface"
        minSdk = 36
        targetSdk = 36
        versionCode = 101
        versionName = "0.1.1"
        buildConfigField("String", "RELEASES_BASE", "\"$releasesBase\"")
    }

    // The app speaks English (values/) and Polish (values-pl/). Library texts in other languages are
    // left out, so a watch in any other language sees English throughout, not a mix.
    androidResources {
        localeFilters += listOf("en", "pl")
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }

    buildTypes {
        release {
            // No signingConfig: assembleRelease gives an unsigned APK, signed later by CI.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    packaging {
        resources {
            excludes += setOf("META-INF/DEPENDENCIES", "META-INF/LICENSE*", "META-INF/NOTICE*", "META-INF/*.kotlin_module")
            pickFirsts += setOf("**/*.xsd", "**/*.properties")
        }
    }

    lint {
        checkReleaseBuilds = false
    }
}

// The validator depends on com.github.xgouchet:AXML, published only on JitPack. Our own
// CompressedXmlParser in src/main/java takes its place.
configurations.all {
    exclude(group = "com.github.xgouchet", module = "AXML")
}

dependencies {
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.compose.foundation:foundation:1.8.3")
    implementation("androidx.compose.ui:ui:1.8.3")
    implementation("androidx.wear.compose:compose-foundation:1.5.6")
    implementation("androidx.wear.watchfacepush:watchfacepush:1.0.0")
    implementation("com.google.android.wearable.watchface.validator:validator-push-android:1.1.0-alpha01")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2")
    // Android's org.json is only a stub in unit tests.
    testImplementation("org.json:json:20261213")
}

/** Puts THIRD_PARTY_NOTICES.txt into the APK's assets, so the notices ship with the app. */
abstract class NoticesAsset : DefaultTask() {
    @get:InputFile
    @get:PathSensitive(PathSensitivity.NONE)
    abstract val notices: RegularFileProperty

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @TaskAction
    fun copy() {
        val out = outputDir.get().asFile
        out.deleteRecursively()
        out.mkdirs()
        notices.get().asFile.copyTo(out.resolve("THIRD_PARTY_NOTICES.txt"))
    }
}

val noticesAsset = tasks.register<NoticesAsset>("noticesAsset") {
    notices.set(rootProject.layout.projectDirectory.file("THIRD_PARTY_NOTICES.txt"))
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(noticesAsset, NoticesAsset::outputDir)
    }
}
