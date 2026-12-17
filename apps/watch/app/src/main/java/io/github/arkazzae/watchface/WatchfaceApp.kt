package io.github.arkazzae.watchface

import android.app.Application
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import io.github.arkazzae.watchface.catalog.CatalogRepository
import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.files.FaceFiles
import io.github.arkazzae.watchface.net.HttpFetcher
import io.github.arkazzae.watchface.push.FaceSource
import io.github.arkazzae.watchface.push.PutOnController
import io.github.arkazzae.watchface.push.PutOnMemory
import io.github.arkazzae.watchface.push.WatchFacePush
import io.github.arkazzae.watchface.push.WatchFaceValidator
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import java.io.File

/** Wires the parts together once per process. The put-on flow lives here, not in a screen. */
class WatchfaceApp : Application() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    val fetcher by lazy { HttpFetcher(::online, "watchface-app/${BuildConfig.VERSION_NAME}") }
    val files by lazy { FaceFiles(File(filesDir, "store"), fetcher, BuildConfig.RELEASES_BASE) }
    val catalog by lazy { CatalogRepository(files, fetcher) }

    /** Decides which vibration a screen change plays; kept here so a recreated activity does not repeat one. */
    val feedback = io.github.arkazzae.watchface.ui.Feedback()

    val putOn by lazy {
        PutOnController(
            scope = scope,
            push = WatchFacePush(this),
            validator = WatchFaceValidator(packageName),
            source = object : FaceSource {
                override fun online() = fetcher.online()
                override fun isSaved(face: Face) = files.isSaved(face)
                override suspend fun apk(face: Face, progress: (Float) -> Unit): File {
                    val c = (catalog.state.value as? CatalogState.Ready)?.catalog ?: error("no catalog")
                    return files.faceApk(c, face, progress)
                }
                override fun discard(face: Face) {
                    files.apkFile(face).delete()
                }
                override fun hold(face: Face) = files.hold(face)
                override fun release(face: Face) = files.release(face)
            },
            memory = Memory(getSharedPreferences("put_on", Context.MODE_PRIVATE)),
            permissionGranted = { checkSelfPermission(SET_ACTIVE) == PackageManager.PERMISSION_GRANTED },
        )
    }

    private fun online(): Boolean {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return true
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private class Memory(private val prefs: android.content.SharedPreferences) : PutOnMemory {
        override var attemptUsed: Boolean
            get() = prefs.getBoolean("attempt_used", false)
            set(v) { prefs.edit().putBoolean("attempt_used", v).commit() }
        override var permissionAsked: Boolean
            get() = prefs.getBoolean("permission_asked", false)
            set(v) { prefs.edit().putBoolean("permission_asked", v).commit() }
    }

    companion object {
        const val SET_ACTIVE = "com.google.wear.permission.SET_PUSHED_WATCH_FACE_AS_ACTIVE"
    }
}
