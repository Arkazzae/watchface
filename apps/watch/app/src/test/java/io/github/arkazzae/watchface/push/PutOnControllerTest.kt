package io.github.arkazzae.watchface.push

import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.catalog.Catalog
import io.github.arkazzae.watchface.catalog.Variant
import io.github.arkazzae.watchface.files.CheckFailed
import io.github.arkazzae.watchface.net.NetError
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

@OptIn(ExperimentalCoroutinesApi::class)
class PutOnControllerTest {
    private fun face(id: String, version: Long = 1) =
        Face(id, version, mapOf("en" to id), null, "pkg.$id", "$id.apk", 10, "0".repeat(64), "$id.png", null)

    private val orbit = face("orbit")
    private val redline = face("redline")

    /** The push service as measured on the watch: one slot, active state, one setActive per install. */
    private class FakePush : PushService {
        var slot: Installed? = null
        var active: String? = null
        var attemptsLeft = 1
        var loseBindingOnce = false
        var loseSetActiveReply = false
        var reconnects = 0
        val calls = mutableListOf<String>()

        private fun binding() {
            if (loseBindingOnce) {
                loseBindingOnce = false
                throw PushError.LostBinding()
            }
        }

        override suspend fun installed(): List<Installed> {
            binding(); calls += "list"
            return listOfNotNull(slot)
        }

        override suspend fun add(apk: File, token: String): Installed {
            binding(); calls += "add"
            if (slot != null) throw PushError.SlotFull()
            return Installed("slot-1", apk.name, 1).also { slot = it }
        }

        override suspend fun update(slot: String, apk: File, token: String): Installed {
            binding(); calls += "update"
            val wasActive = active == this.slot?.packageName
            return Installed(slot, apk.name, 1).also {
                this.slot = it
                // An in-place swap of the active face stays active.
                if (wasActive) active = it.packageName
            }
        }

        override suspend fun isActive(packageName: String): Boolean {
            binding(); calls += "isActive"
            return active == packageName
        }

        override suspend fun setActive(slot: String) {
            binding(); calls += "setActive"
            if (attemptsLeft-- <= 0) throw PushError.AttemptsUsed()
            active = this.slot?.packageName
            if (loseSetActiveReply) {
                // The watch did it, but the answer never came back.
                loseSetActiveReply = false
                throw PushError.LostBinding()
            }
        }

        override fun reconnect() {
            reconnects++
        }
    }

    private class Source(var online: Boolean = true) : FaceSource {
        val saved = mutableSetOf<String>()
        var fail: Exception? = null
        var gate: CompletableDeferred<Unit>? = null
        val discarded = mutableListOf<String>()
        val held = mutableMapOf<String, Int>()

        /** How many downloads ran at the same time at most; they would share one .part file. */
        var inside = 0
        var maxInside = 0
        override fun online() = online
        override fun isSaved(face: Face) = face.id in saved
        override suspend fun apk(face: Face, progress: (Float) -> Unit): File {
            inside++
            maxInside = maxOf(maxInside, inside)
            try {
                progress(0.5f)
                // Like a blocking read, the wait does not notice cancellation; it fails once the connection closes.
                gate?.let { g -> withContext(NonCancellable) { g.await() } }
                fail?.let { throw it }
                saved += face.id
                return File(face.packageName)
            } finally {
                inside--
            }
        }
        override fun discard(face: Face) {
            discarded += face.id
            saved -= face.id
        }
        override fun hold(face: Face) {
            held[face.id] = (held[face.id] ?: 0) + 1
        }
        override fun release(face: Face) {
            held[face.id] = held.getValue(face.id) - 1
        }
    }

    private class Memory : PutOnMemory {
        override var attemptUsed = false
        override var permissionAsked = false
    }

    private class Setup(scope: TestScope, granted: Boolean = false, token: String? = "token") {
        val push = FakePush()
        val source = Source()
        val memory = Memory()
        var granted = granted
        val c = PutOnController(scope, push, object : Validator {
            override suspend fun token(apk: File) = token
        }, source, memory) { this.granted }
    }

    @Test
    fun colorSwapInstallsTheExactChosenPackageAndKeepsTheSlotActive() = runTest {
        val s = Setup(this)
        val azure = face("prad").copy(variant = Variant("prad", mapOf("en" to "Azure"), 0xff38dbe0.toInt(), 0))
        val iris = face("pradirys").copy(variant = Variant("prad", mapOf("en" to "Iris"), 0xff8456ff.toInt(), 1))
        val catalog = Catalog(listOf(azure, iris))
        s.push.slot = Installed("slot-1", azure.packageName, 1)
        s.push.active = azure.packageName
        val pick = catalog.visibleFaces(mapOf(azure.pageKey to iris.id), azure.id).single()
        assertTrue(s.c.start(pick))
        assertFalse(s.c.start(azure))
        assertEquals(iris, s.c.requestedFace)
        advanceUntilIdle()
        assertEquals(setOf(iris.id), s.source.saved)
        assertEquals(iris.packageName, s.c.onWatch.value.installed?.packageName)
        assertEquals(PutOn.Idle, s.c.state.value)
        assertTrue(s.c.onWatch.value.active)
    }

    @Test
    fun firstTimeAsksThenSetsTheFace() = runTest {
        val s = Setup(this)
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(PutOn.NeedPermission("orbit"), s.c.state.value)
        assertEquals(listOf("list", "add"), s.push.calls.take(2))

        s.granted = true
        s.c.onPermissionResult(orbit, true)
        advanceUntilIdle()
        assertEquals(PutOn.Done("orbit"), s.c.state.value)
        assertTrue(s.memory.attemptUsed)
        assertTrue(s.c.onWatch.value.active)
    }

    @Test
    fun permissionRefusedMeansByHand() = runTest {
        val s = Setup(this)
        s.c.start(orbit)
        advanceUntilIdle()
        s.c.onPermissionResult(orbit, false)
        assertEquals(PutOn.ByHand("orbit"), s.c.state.value)
        assertFalse(s.push.calls.contains("setActive"))

        // Next time the app does not ask again: the dialog would not come back.
        s.c.dismiss()
        s.c.start(redline)
        advanceUntilIdle()
        assertEquals(PutOn.ByHand("redline"), s.c.state.value)
    }

    @Test
    fun attemptsUsedUpMeansByHand() = runTest {
        val s = Setup(this, granted = true)
        // Reinstalled app whose memory was lost, but the watch still counts the attempt.
        s.push.attemptsLeft = 0
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(PutOn.ByHand("orbit"), s.c.state.value)
        assertTrue(s.memory.attemptUsed)

        // Afterwards it does not even try.
        s.c.dismiss()
        s.push.calls.clear()
        s.c.start(redline)
        advanceUntilIdle()
        assertEquals(PutOn.ByHand("redline"), s.c.state.value)
        assertFalse(s.push.calls.contains("setActive"))
    }

    @Test
    fun swapOfTheActiveFaceStaysOn() = runTest {
        val s = Setup(this)
        s.push.slot = Installed("slot-1", "pkg.orbit", 1)
        s.push.active = "pkg.orbit"
        s.memory.attemptUsed = true
        s.c.start(redline)
        advanceUntilIdle()
        assertTrue(s.push.calls.contains("update"))
        assertFalse(s.push.calls.contains("add"))
        assertEquals(PutOn.Idle, s.c.state.value)
        assertEquals("pkg.redline", s.c.onWatch.value.installed?.packageName)
        assertTrue(s.c.onWatch.value.active)
    }

    @Test
    fun slotTakenByAnOlderFaceIsUpdated() = runTest {
        val s = Setup(this)
        s.push.slot = Installed("slot-1", "pkg.redline", 1)
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(listOf("list", "update"), s.push.calls.take(2))
        assertEquals(PutOn.NeedPermission("orbit"), s.c.state.value)
    }

    @Test
    fun lostBindingMakesANewConnectionAndGoesOn() = runTest {
        val s = Setup(this)
        s.push.loseBindingOnce = true
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(1, s.push.reconnects)
        assertEquals(PutOn.NeedPermission("orbit"), s.c.state.value)
    }

    @Test
    fun sameVersionAlreadyThereIsNotInstalledAgain() = runTest {
        val s = Setup(this)
        s.push.slot = Installed("slot-1", "pkg.orbit", 1)
        s.c.start(orbit)
        advanceUntilIdle()
        assertFalse(s.push.calls.contains("update"))
        assertFalse(s.push.calls.contains("add"))
        assertEquals(PutOn.NeedPermission("orbit"), s.c.state.value)
    }

    @Test
    fun offlineWithoutTheFileShowsNoConnection() = runTest {
        val s = Setup(this)
        s.source.online = false
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(PutOn.Offline("orbit"), s.c.state.value)

        // A saved face still goes on.
        s.c.dismiss()
        s.source.saved += "orbit"
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(PutOn.NeedPermission("orbit"), s.c.state.value)
    }

    @Test
    fun failuresSayWhatHappened() = runTest {
        val s = Setup(this)
        s.source.fail = NetError.Dropped()
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(Failure.DROPPED, (s.c.state.value as PutOn.Failed).why)
        assertEquals(0.35f, (s.c.state.value as PutOn.Failed).at, 0.001f)

        s.c.dismiss()
        s.source.fail = CheckFailed("hash")
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(Failure.CHECK, (s.c.state.value as PutOn.Failed).why)

        s.c.dismiss()
        s.source.fail = NetError.NoConnection()
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(PutOn.Offline("orbit"), s.c.state.value)
        assertTrue(s.push.calls.isEmpty())
    }

    @Test
    fun rejectedByTheValidatorIsDeletedAndNotInstalled() = runTest {
        val s = Setup(this, token = null)
        s.c.start(orbit)
        advanceUntilIdle()
        assertEquals(Failure.NOT_ACCEPTED, (s.c.state.value as PutOn.Failed).why)
        assertEquals(listOf("orbit"), s.source.discarded)
        assertTrue(s.push.calls.isEmpty())
    }

    @Test
    fun backCancelsTheDownloadAndDoubleTapsAreIgnored() = runTest {
        val s = Setup(this)
        s.source.gate = CompletableDeferred()
        s.c.start(orbit)
        s.c.start(orbit)
        s.c.start(redline)
        advanceUntilIdle()
        assertEquals(PutOn.Working("orbit", 0.35f, Stage.DOWNLOAD), s.c.state.value)
        // Closing the connection makes the read fail; that must not turn into "connection dropped".
        s.source.fail = NetError.Dropped()
        assertTrue(s.c.cancel())
        s.source.gate?.complete(Unit)
        advanceUntilIdle()
        assertEquals(PutOn.Idle, s.c.state.value)
        assertTrue(s.push.calls.isEmpty())
    }

    @Test
    fun refreshTellsWhatIsOnTheWatch() = runTest {
        val s = Setup(this)
        s.push.slot = Installed("slot-1", "pkg.redline", 1)
        s.push.active = "pkg.redline"
        s.c.refresh()
        assertEquals(OnWatch(Installed("slot-1", "pkg.redline", 1), true), s.c.onWatch.value)
    }

    @Test
    fun aCancelledJobDoesNotChangeWhatIsShown() = runTest {
        val s = Setup(this)
        s.source.gate = CompletableDeferred()
        s.c.start(orbit)
        advanceUntilIdle()
        assertTrue(s.c.cancel())
        // The read finishes after all, as a blocking read can.
        s.source.gate?.complete(Unit)
        advanceUntilIdle()
        assertEquals(PutOn.Idle, s.c.state.value)
        assertTrue(s.push.calls.isEmpty())
        assertEquals(0, s.source.held["orbit"])
    }

    @Test
    fun putOnAgainRightAfterBackWaitsForTheOldDownload() = runTest {
        val s = Setup(this)
        val gate = CompletableDeferred<Unit>()
        s.source.gate = gate
        s.c.start(orbit)
        advanceUntilIdle()
        assertTrue(s.c.cancel())
        s.c.start(orbit)
        advanceUntilIdle()
        val inside = s.source.inside
        val shown = s.c.state.value
        // Let both end before checking, or a failed check would leave them waiting for ever.
        gate.complete(Unit)
        advanceUntilIdle()
        // The old download had not ended yet, so the new one had not started.
        assertEquals(1, inside)
        assertEquals(PutOn.Working("orbit", 0f, Stage.DOWNLOAD), shown)
        assertEquals(1, s.source.maxInside)
        assertEquals(PutOn.NeedPermission("orbit"), s.c.state.value)
        assertEquals(1, s.push.calls.count { it == "add" })
        assertEquals(0, s.source.held["orbit"])
    }

    @Test
    fun lostReplyOfSetActiveStillEndsAsDone() = runTest {
        val s = Setup(this, granted = true)
        s.push.loseSetActiveReply = true
        s.c.start(orbit)
        advanceUntilIdle()
        // The retry was told the attempt is used, but the face is on: that is what counts.
        assertEquals(2, s.push.calls.count { it == "setActive" })
        assertEquals(PutOn.Done("orbit"), s.c.state.value)
        assertTrue(s.memory.attemptUsed)
    }
}
