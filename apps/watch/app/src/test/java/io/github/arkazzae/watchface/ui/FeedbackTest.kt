package io.github.arkazzae.watchface.ui

import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.push.Failure
import io.github.arkazzae.watchface.push.PutOn
import io.github.arkazzae.watchface.push.Stage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FeedbackTest {
    private val download = PutOn.Working("orbit", 0.3f, Stage.DOWNLOAD)
    private val check = PutOn.Working("orbit", 0.9f, Stage.CHECK)
    private val install = PutOn.Working("orbit", 0.9f, Stage.INSTALL)
    private val installed = PutOn.Working("orbit", 1f, Stage.INSTALL)

    /** What plays over a sequence of shown states, starting from a resting app. */
    private fun Feedback.play(vararg states: PutOn) = (listOf<PutOn>(PutOn.Idle) + states).mapNotNull { putOn(it) }

    @Test
    fun successPlaysOnceWhenTheResultShows() {
        val f = Feedback()
        assertEquals(listOf(Haptic.SUCCESS), f.play(download, check, install, installed, PutOn.Done("orbit")))
    }

    @Test
    fun swapInPlaceIsASuccessToo() {
        assertEquals(listOf(Haptic.SUCCESS), Feedback().play(download, check, install, installed, PutOn.Idle))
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
        assertEquals(null, f.catalog(CatalogState.Ready(io.github.arkazzae.watchface.catalog.Catalog(emptyList()))))
    }

    @Test
    fun cancelledDragsAndRepeatedPageReportsAreSilent() {
        val feedback = PageFeedback(initialPage = 2)
        assertNull(feedback.settled(2, userInitiated = true, nowMillis = 0))
        assertEquals(Haptic.PAGE, feedback.settled(5, userInitiated = true, nowMillis = 100))
        assertNull(feedback.settled(5, userInitiated = true, nowMillis = 500))
    }

    @Test
    fun programmaticChangesUpdateTheSelectionSilently() {
        val feedback = PageFeedback(initialPage = 0)
        assertNull(feedback.settled(4, userInitiated = false, nowMillis = 0))
        assertNull(feedback.settled(4, userInitiated = true, nowMillis = 20))
        assertEquals(Haptic.PAGE, feedback.settled(0, userInitiated = true, nowMillis = 40))
    }

    @Test
    fun fastTurnsSpaceTheTicksAndReturnToNormalAfterAPause() {
        val feedback = PageFeedback(initialPage = 0)
        assertEquals(Haptic.PAGE, feedback.settled(1, userInitiated = true, nowMillis = 0))
        assertNull(feedback.settled(2, userInitiated = true, nowMillis = 79))
        assertEquals(Haptic.PAGE_FAST, feedback.settled(3, userInitiated = true, nowMillis = 80))
        assertEquals(Haptic.PAGE_FAST, feedback.settled(2, userInitiated = true, nowMillis = 319))
        assertEquals(Haptic.PAGE, feedback.settled(1, userInitiated = true, nowMillis = 559))
    }

    @Test
    fun suppressedTickIsNeverPlayedLate() {
        val feedback = PageFeedback(initialPage = 0)
        assertEquals(Haptic.PAGE, feedback.settled(1, userInitiated = true, nowMillis = 0))
        assertNull(feedback.settled(2, userInitiated = true, nowMillis = 10))
        assertNull(feedback.settled(2, userInitiated = true, nowMillis = 500))
    }
}
