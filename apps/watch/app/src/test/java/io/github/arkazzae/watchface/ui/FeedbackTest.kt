package io.github.arkazzae.watchface.ui

import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.push.Failure
import io.github.arkazzae.watchface.push.PutOn
import io.github.arkazzae.watchface.push.Stage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FeedbackTest {
    private val download = PutOn.Working("orbit", 0.3f, Stage.DOWNLOAD)
    private val check = PutOn.Working("orbit", 0.9f, Stage.CHECK)
    private val install = PutOn.Working("orbit", 0.9f, Stage.INSTALL)
    private val swept = PutOn.Working("orbit", 1f, Stage.INSTALL)

    /** What plays over a sequence of shown states, starting from a resting app. */
    private fun Feedback.play(vararg states: PutOn) = (listOf<PutOn>(PutOn.Idle) + states).mapNotNull { putOn(it) }

    @Test
    fun successPlaysOnceWhenTheResultShows() {
        val f = Feedback()
        assertEquals(listOf(Haptic.SUCCESS), f.play(download, check, install, swept, PutOn.Done("orbit")))
    }

    @Test
    fun swapInPlaceIsASuccessToo() {
        assertEquals(listOf(Haptic.SUCCESS), Feedback().play(download, check, install, swept, PutOn.Idle))
    }

    @Test
    fun failureAndNoConnectionReject() {
        assertEquals(listOf(Haptic.FAILURE), Feedback().play(download, PutOn.Failed("orbit", Failure.DROPPED, 0.3f)))
        assertEquals(listOf(Haptic.FAILURE), Feedback().play(download, PutOn.Offline("orbit")))
        assertEquals(listOf(Haptic.FAILURE), Feedback().play(install, PutOn.Failed("orbit", Failure.INSTALL, 0.9f)))
    }

    @Test
    fun backDuringADownloadClicksAndDoesNotReject() {
        assertEquals(listOf(Haptic.CLICK), Feedback().play(download, PutOn.Idle))
        assertEquals(listOf(Haptic.CLICK), Feedback().play(download, check, PutOn.Idle))
    }

    @Test
    fun neitherSuccessNorFailureIsALightClickAtMost() {
        val f = Feedback()
        assertEquals(listOf(Haptic.CLICK), f.play(download, install, PutOn.NeedPermission("orbit")))
        // After the system dialog: allowed gives success, refused stays quiet.
        assertEquals(Haptic.SUCCESS, f.putOn(PutOn.Done("orbit")))
        val g = Feedback()
        g.play(download, install, PutOn.NeedPermission("orbit"))
        assertEquals(null, g.putOn(PutOn.ByHand("orbit")))
        assertEquals(listOf(Haptic.CLICK), Feedback().play(download, install, PutOn.ByHand("orbit")))
    }

    @Test
    fun theSameScreenShownAgainIsSilent() {
        val f = Feedback()
        f.play(download, PutOn.Failed("orbit", Failure.SERVER, 0.3f))
        // The activity is recreated and shows the same result screen again.
        assertEquals(null, f.putOn(PutOn.Failed("orbit", Failure.SERVER, 0.3f)))
        // A fresh process starts at rest: nothing for whatever shows first.
        assertEquals(null, Feedback().putOn(PutOn.Done("orbit")))
        // Leaving a result screen is silent.
        assertEquals(null, f.putOn(PutOn.Idle))
    }

    @Test
    fun catalogRejectsOnlyAfterTryAgain() {
        val f = Feedback()
        assertEquals(null, f.catalog(CatalogState.Loading))
        // Opening the app offline: the screen says it, without a buzz.
        assertEquals(null, f.catalog(CatalogState.Missing(offline = true)))
        f.catalogRetried()
        assertEquals(null, f.catalog(CatalogState.Loading))
        assertEquals(Haptic.FAILURE, f.catalog(CatalogState.Missing(offline = true)))
        assertEquals(null, f.catalog(CatalogState.Missing(offline = true)))
        // Try again that works: the faces appearing are enough.
        f.catalogRetried()
        f.catalog(CatalogState.Loading)
        assertEquals(null, f.catalog(CatalogState.Ready(io.github.arkazzae.watchface.catalog.Catalog("v1", emptyList()))))
    }

    @Test
    fun endBumpPlaysOnceUntilTheHandComesBack() {
        val b = EndBump()
        assertFalse(b.update(10f, 36f))
        assertTrue(b.update(36f, 36f))
        // Turning on against the end: no more bumps.
        assertFalse(b.update(36f, 36f))
        assertFalse(b.update(30f, 36f))
        assertFalse(b.update(36f, 36f))
        // Back from it, then to the end again.
        assertFalse(b.update(5f, 36f))
        assertTrue(b.update(36f, 36f))
    }

    @Test
    fun fastTurningUsesTheLighterTick() {
        assertEquals(Haptic.PAGE, pageHaptic(0f))
        assertEquals(Haptic.PAGE_FAST, pageHaptic(1f))
    }
}
