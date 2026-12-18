package io.github.arkazzae.watchface.catalog

import io.github.arkazzae.watchface.files.FaceFiles
import io.github.arkazzae.watchface.net.Fetcher
import io.github.arkazzae.watchface.net.NetError
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.util.concurrent.atomic.AtomicBoolean

sealed interface CatalogState {
    data object Loading : CatalogState

    /** [catalog] is the newest one the app has; it may be the saved copy while offline. */
    data class Ready(val catalog: Catalog) : CatalogState

    /** No catalog has ever loaded. [offline] tells "no connection" apart from a broken download. */
    data class Missing(val offline: Boolean) : CatalogState
}

/** Loads the catalog: the saved copy first, so the app opens offline, then the current one from the network. */
class CatalogRepository(
    private val files: FaceFiles,
    private val fetcher: Fetcher,
    private val clock: () -> Long = { android.os.SystemClock.elapsedRealtime() },
) {
    private val _state = MutableStateFlow<CatalogState>(CatalogState.Loading)
    val state: StateFlow<CatalogState> = _state

    /** True when the current catalog uses a schema this version of the app cannot read. */
    private val _needsUpdate = MutableStateFlow(false)
    val needsUpdate: StateFlow<Boolean> = _needsUpdate

    /** Goes up each time a picture arrives, so screens showing a placeholder can look again. */
    private val _pictures = MutableStateFlow(0)
    val pictures: StateFlow<Int> = _pictures

    private val lock = Mutex()

    /** Set while a refresh runs, so a second one (resume, Try again) does not start beside it. */
    private val refreshing = AtomicBoolean(false)

    /** When the last refresh got a catalog that parsed, from [clock]; 0 means never in this process. */
    @Volatile
    private var lastSuccess = 0L

    suspend fun load() = lock.withLock {
        if (_state.value is CatalogState.Ready) return@withLock
        val saved = withContext(Dispatchers.IO) {
            files.dropPartials()
            files.catalogFile.takeIf { it.isFile }?.readText()
        }
        val parsed = saved?.let { CatalogParser.parse(it) }
        if (parsed is ParseResult.Ok) _state.value = CatalogState.Ready(parsed.catalog)
    }

    /** A recent catalog can still have missing previews after a lost connection or a cancelled load. */
    suspend fun refreshStale() {
        refresh(includeCatalog = lastSuccess == 0L || clock() - lastSuccess >= STALE_MS)
    }

    /** Try again on a screen without faces: shows that it is working, then the result. */
    suspend fun retry() {
        if (refreshing.get()) return
        if (_state.value !is CatalogState.Ready) {
            _state.value = CatalogState.Loading
            // Without a connection the answer is instant; let the person see that it tried.
            delay(MIN_LOADING_MS)
        }
        refresh()
        // A refresh that was already running when the tap came may have ended in between.
        if (_state.value is CatalogState.Loading) _state.value = CatalogState.Missing(offline = !fetcher.online())
    }

    /** Fetches the catalog if needed, then missing previews. Only one refresh can run at a time. */
    suspend fun refresh(includeCatalog: Boolean = true) {
        if (!refreshing.compareAndSet(false, true)) return
        try {
            if (includeCatalog) fetchCatalog()
            // Inside the guard too: two runs would write the same picture's .tmp file.
            (_state.value as? CatalogState.Ready)?.let { fetchPreviews(it.catalog) }
        } finally {
            refreshing.set(false)
        }
    }

    private suspend fun fetchCatalog() {
        lock.withLock {
            val text = try {
                fetcher.get(files.catalogUrl()) { readLimited(it, MAX_CATALOG_BYTES) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: IOException) {
                if (_state.value !is CatalogState.Ready) _state.value = CatalogState.Missing(offline = e is NetError.NoConnection || !fetcher.online())
                return@withLock
            }
            when (val parsed = CatalogParser.parse(text)) {
                is ParseResult.Ok -> {
                    _needsUpdate.value = false
                    withContext(Dispatchers.IO) {
                        // If saving fails (a full disk), the catalog still works until the app closes.
                        try {
                            writeAtomically(files.catalogFile, text)
                            files.prune(parsed.catalog)
                        } catch (e: IOException) {
                            Unit
                        }
                    }
                    lastSuccess = clock()
                    // The same catalog again changes nothing on screen.
                    if (_state.value != CatalogState.Ready(parsed.catalog)) _state.value = CatalogState.Ready(parsed.catalog)
                }
                is ParseResult.TooNew -> {
                    _needsUpdate.value = true
                    if (_state.value !is CatalogState.Ready) _state.value = CatalogState.Missing(offline = false)
                }
                is ParseResult.Invalid -> {
                    if (_state.value !is CatalogState.Ready) _state.value = CatalogState.Missing(offline = false)
                }
            }
        }
    }

    /** Fill one preview per page before the additional colors, in catalog order within each pass. */
    private suspend fun fetchPreviews(catalog: Catalog) = withContext(Dispatchers.IO) {
        for (face in catalog.faces.sortedBy { it != catalog.pages.getValue(it.pageKey).first() }) {
            val target = files.previewFile(face)
            if (target.isFile) continue
            if (files.picture(catalog, face.preview, target) != null) _pictures.value += 1
        }
    }

    /** The always-on picture, fetched on demand when the face is held. */
    suspend fun ambient(face: Face): File? {
        val catalog = (_state.value as? CatalogState.Ready)?.catalog ?: return null
        val name = face.ambient ?: return null
        return withContext(Dispatchers.IO) { files.picture(catalog, name, files.ambientFile(face)) }
    }

    private fun readLimited(input: java.io.InputStream, limit: Int): String {
        val out = ByteArrayOutputStream()
        val buf = ByteArray(16 * 1024)
        while (true) {
            val n = input.read(buf)
            if (n < 0) break
            out.write(buf, 0, n)
            if (out.size() > limit) throw IOException("catalog larger than $limit bytes")
        }
        return out.toString(Charsets.UTF_8.name())
    }

    private fun writeAtomically(target: File, text: String) {
        target.parentFile?.mkdirs()
        val tmp = File(target.parentFile, target.name + ".tmp")
        tmp.writeText(text)
        if (!tmp.renameTo(target)) {
            tmp.delete()
            throw IOException("could not save the catalog")
        }
    }

    companion object {
        private const val MAX_CATALOG_BYTES = 1024 * 1024
        private const val STALE_MS = 60 * 60 * 1000L
        private const val MIN_LOADING_MS = 600L
    }
}
