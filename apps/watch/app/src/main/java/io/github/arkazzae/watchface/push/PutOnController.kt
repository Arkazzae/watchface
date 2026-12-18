package io.github.arkazzae.watchface.push

import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.files.CheckFailed
import io.github.arkazzae.watchface.files.DiskFull
import io.github.arkazzae.watchface.net.NetError
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

/** Where the put-on flow stands. The screens follow it one to one. */
sealed interface PutOn {
    data object Idle : PutOn

    /** Downloading, checking or installing. Only the first two can be cancelled. */
    data class Working(val faceId: String, val progress: Float, val stage: Stage) : PutOn

    /** Installed, not active, the one attempt is unused: explain before the system asks (S06). */
    data class NeedPermission(val faceId: String) : PutOn

    data class Done(val faceId: String) : PutOn
    data class ByHand(val faceId: String) : PutOn
    data class Offline(val faceId: String) : PutOn
    data class Failed(val faceId: String, val why: Failure, val at: Float) : PutOn
}

enum class Stage { DOWNLOAD, CHECK, INSTALL }

enum class Failure {
    /** The transfer started and stopped. */
    DROPPED,

    /** The server answered without the file. */
    SERVER,

    /** Size or SHA-256 did not match the catalog. */
    CHECK,

    /** No room left on the watch. */
    SPACE,

    /** The file arrived but could not be written. */
    SAVE,

    /** Google's validator rejected the file. */
    NOT_ACCEPTED,

    /** The push service refused or failed. */
    INSTALL,
}

/** What the push service says about this app's face. The only source of truth for "on your watch". */
data class OnWatch(val installed: Installed?, val active: Boolean)

/** Files of faces, as the put-on flow needs them. */
interface FaceSource {
    fun online(): Boolean
    fun isSaved(face: Face): Boolean
    suspend fun apk(face: Face, progress: (Float) -> Unit): File

    /** Deletes a file that the validator rejected, so it is never offered again. */
    fun discard(face: Face)

    /** Keeps the files of [face] from being cleaned up while a put-on uses them; ended by [release]. */
    fun hold(face: Face)
    fun release(face: Face)
}

/** Small things that must outlive the process. */
interface PutOnMemory {
    /** setWatchFaceAsActive was spent (it works once per install). */
    var attemptUsed: Boolean

    /** The system permission dialog was shown once. */
    var permissionAsked: Boolean
}

/**
 * Downloads, checks and installs one face at a time, then makes it active if it may. Lives as long as
 * the process, so the screen turning off or the activity being recreated does not interrupt it. After a
 * restart nothing is assumed: [refresh] asks the push service.
 */
class PutOnController(
    private val scope: CoroutineScope,
    private val push: PushService,
    private val validator: Validator,
    private val source: FaceSource,
    private val memory: PutOnMemory,
    private val permissionGranted: () -> Boolean,
) {
    private val _state = MutableStateFlow<PutOn>(PutOn.Idle)
    val state: StateFlow<PutOn> = _state

    private val _onWatch = MutableStateFlow(OnWatch(null, false))
    val onWatch: StateFlow<OnWatch> = _onWatch

    private var job: Job? = null
    private val refreshLock = Mutex()

    /** Keep the exact package through a catalog refresh, including the permission and retry screens. */
    var requestedFace: Face? = null
        private set

    /**
     * Starts putting [face] on. A second call while one runs is ignored, so a double tap does nothing.
     * Returns whether this call started it.
     */
    fun start(face: Face): Boolean {
        synchronized(this) {
            if (job?.isActive == true || _state.value is PutOn.Working) return false
            requestedFace = face
            _state.value = PutOn.Working(face.id, 0f, Stage.DOWNLOAD)
            launch { run(face) }
            return true
        }
    }

    /** Back during download or check. Returns false once installing began, which cannot be stopped. */
    fun cancel(): Boolean = synchronized(this) {
        val s = _state.value
        if (s !is PutOn.Working) return@synchronized false
        if (s.stage == Stage.INSTALL) return@synchronized false
        job?.cancel()
        _state.value = PutOn.Idle
        true
    }

    /** Leaves a result screen. */
    fun dismiss() {
        synchronized(this) {
            if (_state.value !is PutOn.Working) _state.value = PutOn.Idle
        }
    }

    /** The answer of the system permission dialog that followed S06. */
    fun onPermissionResult(face: Face, granted: Boolean) {
        memory.permissionAsked = true
        synchronized(this) {
            if (!granted) {
                _state.value = PutOn.ByHand(face.id)
                return
            }
            launch { activate(face) }
        }
    }

    /**
     * Runs [block] as the one job of this controller. A cancelled job may still be ending (closing
     * the connection, deleting its .part file), so the new one waits for it before touching any file.
     */
    private fun launch(block: suspend () -> Unit) {
        val previous = job
        // Started only once it is the current job, so its first state change is not taken for a stale one.
        val next = scope.launch(start = CoroutineStart.LAZY) {
            previous?.cancelAndJoin()
            block()
        }
        job = next
        next.start()
    }

    /**
     * Sets the state for the job that is running now. A job that was cancelled (Back) ends on its own
     * time and must not overwrite what the person sees after that.
     */
    private fun put(self: Job, s: PutOn) {
        synchronized(this) {
            if (self.isActive && job === self) _state.value = s
        }
    }

    /** Asks the push service which face is in the slot and whether it is on. */
    suspend fun refresh() {
        refreshLock.withLock {
            try {
                val ours = retrying { push.installed() }.firstOrNull()
                val active = ours != null && retrying { push.isActive(ours.packageName) }
                _onWatch.value = OnWatch(ours, active)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                // Keep what we knew; the next refresh may succeed.
            }
        }
    }

    private suspend fun run(face: Face) {
        val self = currentCoroutineContext()[Job]!!
        source.hold(face)
        try {
            run(face, self)
        } finally {
            source.release(face)
        }
    }

    private suspend fun run(face: Face, self: Job) {
        val saved = source.isSaved(face)
        if (!saved && !source.online()) {
            put(self, PutOn.Offline(face.id))
            return
        }
        // Download fills the first part of the sweep, the check the next, installing the rest.
        val checkAt = if (saved) 0f else DOWNLOAD_SHARE
        var at = 0f
        val apk = try {
            source.apk(face) { p ->
                at = p.coerceIn(0f, 1f) * checkAt
                put(self, PutOn.Working(face.id, at, Stage.DOWNLOAD))
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            // Back closes the connection, which surfaces as a read error; that is a cancel, not a failure.
            currentCoroutineContext().ensureActive()
            put(
                self,
                when (e) {
                    is NetError.NoConnection -> PutOn.Offline(face.id)
                    else -> PutOn.Failed(face.id, downloadFailure(e), at)
                },
            )
            return
        }
        currentCoroutineContext().ensureActive()
        put(self, PutOn.Working(face.id, CHECK_END, Stage.CHECK))
        val token = try {
            validator.token(apk)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            currentCoroutineContext().ensureActive()
            null
        }
        currentCoroutineContext().ensureActive()
        if (token == null) {
            source.discard(face)
            put(self, PutOn.Failed(face.id, Failure.NOT_ACCEPTED, CHECK_END))
            return
        }
        // From here on the push service is changing the watch; Back no longer stops it.
        // Switching to INSTALL and Back are both under the lock, so Back cannot slip in between.
        synchronized(this) {
            self.ensureActive()
            if (job === self) _state.value = PutOn.Working(face.id, CHECK_END, Stage.INSTALL)
        }
        withContext(NonCancellable) {
            try {
                install(face, apk, token)
            } catch (e: Exception) {
                refresh()
                put(self, PutOn.Failed(face.id, Failure.INSTALL, CHECK_END))
                return@withContext
            }
            put(self, PutOn.Working(face.id, 1f, Stage.INSTALL))
            refresh()
            afterInstall(face, self)
        }
    }

    private suspend fun install(face: Face, apk: File, token: String) {
        val ours = retrying { push.installed() }.firstOrNull()
        when {
            ours == null -> try {
                retrying { push.add(apk, token) }
            } catch (e: PushError.SlotFull) {
                // The slot is ours but the list missed it; update what is there.
                val again = retrying { push.installed() }.firstOrNull() ?: throw e
                retrying { push.update(again.slot, apk, token) }
            }
            // Already there in this version (for example after the process died mid-way): nothing to install.
            ours.packageName == face.packageName && ours.versionCode >= face.version -> Unit
            // One slot per app: another face, or an older version, is replaced in place.
            else -> try {
                retrying { push.update(ours.slot, apk, token) }
            } catch (e: PushError.InvalidSlot) {
                retrying { push.add(apk, token) }
            }
        }
    }

    private suspend fun afterInstall(face: Face, self: Job) {
        val now = _onWatch.value
        val ours = now.installed?.takeIf { it.packageName == face.packageName }
        val next = when {
            // A face swapped in place keeps being the active one.
            ours != null && now.active -> PutOn.Idle
            memory.attemptUsed -> PutOn.ByHand(face.id)
            permissionGranted() -> {
                activate(face, self)
                return
            }
            memory.permissionAsked -> PutOn.ByHand(face.id)
            else -> PutOn.NeedPermission(face.id)
        }
        put(self, next)
    }

    private suspend fun activate(face: Face) = activate(face, currentCoroutineContext()[Job]!!)

    private suspend fun activate(face: Face, self: Job) {
        val result = try {
            val slot = _onWatch.value.installed?.takeIf { it.packageName == face.packageName }?.slot
                ?: retrying { push.installed() }.first { it.packageName == face.packageName }.slot
            retrying { push.setActive(slot) }
            memory.attemptUsed = true
            PutOn.Done(face.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: PushError.AttemptsUsed) {
            memory.attemptUsed = true
            PutOn.ByHand(face.id)
        } catch (e: Exception) {
            // Missing permission or anything else: the face is installed, so setting it by hand works.
            PutOn.ByHand(face.id)
        }
        refresh()
        // setActive can go through while its reply is lost; the retry then reports the attempt as
        // used. What the push service says now is what counts.
        val now = _onWatch.value
        val isOn = now.active && now.installed?.packageName == face.packageName
        if (isOn && result !is PutOn.Done) memory.attemptUsed = true
        put(self, if (isOn) PutOn.Done(face.id) else result)
    }

    /** After the watch slept the binding to the service is gone; a new manager fixes it. One retry. */
    private suspend fun <T> retrying(block: suspend () -> T): T = try {
        block()
    } catch (e: PushError.LostBinding) {
        push.reconnect()
        block()
    }

    private fun downloadFailure(e: Exception) = when (e) {
        is CheckFailed -> Failure.CHECK
        is DiskFull -> Failure.SPACE
        is NetError.Status -> Failure.SERVER
        is NetError -> Failure.DROPPED
        else -> Failure.SAVE
    }

    companion object {
        const val DOWNLOAD_SHARE = 0.7f
        const val CHECK_END = 0.9f
    }
}
