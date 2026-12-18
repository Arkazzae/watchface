package io.github.arkazzae.watchface.ui

import android.os.SystemClock
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.View
import io.github.arkazzae.watchface.BuildConfig
import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.push.PutOn
import io.github.arkazzae.watchface.push.Stage

/**
 * View.performHapticFeedback respects the watch's vibration settings. Reduced motion does not
 * change them.
 *
 * Wear Compose handles rotary feedback on list and text screens. The pager disables its built-in
 * rotary ticks so touch and rotary input share one [PageFeedback].
 */
enum class Haptic(val constant: Int) {
    /** A new face has settled in view. */
    PAGE(HapticFeedbackConstants.SEGMENT_TICK),

    /** Lighter feedback when moving quickly through the catalog. */
    PAGE_FAST(HapticFeedbackConstants.SEGMENT_FREQUENT_TICK),

    /** "Put on" was taken. */
    PUT_ON(HapticFeedbackConstants.VIRTUAL_KEY),

    /** The face is on the watch. */
    SUCCESS(HapticFeedbackConstants.CONFIRM),

    /** It failed, or there is no connection. */
    FAILURE(HapticFeedbackConstants.REJECT),

    /** Other buttons, a pick from a list, or Back during a download. */
    CLICK(HapticFeedbackConstants.CONTEXT_CLICK),
}

/** Plays [Haptic]s on a view. In debug builds each one is logged, so they can be counted on an emulator. */
class Haptics(private val view: View) {
    fun play(h: Haptic) {
        view.performHapticFeedback(h.constant)
        if (BuildConfig.DEBUG) Log.d("watchface", "haptic $h")
    }
}

/**
 * Feed this the settled page, including programmatic changes. A cancelled drag returns to the
 * same page and stays quiet. Drop closely spaced ticks instead of queuing them after the gesture.
 */
class PageFeedback(initialPage: Int) {
    private var page = initialPage
    private var lastTickMillis: Long? = null

    fun settled(page: Int, userInitiated: Boolean, nowMillis: Long = SystemClock.elapsedRealtime()): Haptic? {
        if (this.page == page) return null
        this.page = page
        if (!userInitiated) return null

        val interval = lastTickMillis?.let { nowMillis - it } ?: Long.MAX_VALUE
        if (interval < MIN_TICK_INTERVAL_MS) return null
        lastTickMillis = nowMillis
        return if (interval < FAST_TURN_MS) Haptic.PAGE_FAST else Haptic.PAGE
    }

    private companion object {
        const val MIN_TICK_INTERVAL_MS = 80L
        const val FAST_TURN_MS = 240L
    }
}

/**
 * Which effect the screens of the put-on flow and the catalog play when they change. Kept for the
 * whole process (in the Application), so a recreated activity that shows the same screen again stays
 * silent.
 */
class Feedback {
    private var shown: PutOn? = null
    private var catalog: CatalogState? = null
    private var retried = false

    /**
     * [next] is the put-on state shown on screen. Back during a download gives its own click here
     * as the screen goes back to Idle.
     */
    fun putOn(next: PutOn): Haptic? {
        val prev = shown
        shown = next
        if (prev == null || prev == next) return null
        return when (next) {
            is PutOn.Done -> Haptic.SUCCESS
            is PutOn.Failed, is PutOn.Offline -> Haptic.FAILURE
            // A swap in place of the face that was on ends here, with the face on: success. Only Back
            // ends a download or a check in Idle.
            is PutOn.Idle -> when {
                prev !is PutOn.Working -> null
                prev.stage == Stage.INSTALL -> Haptic.SUCCESS
                else -> Haptic.CLICK
            }
            // Neither success nor failure: a light click as the screen changes, at most.
            is PutOn.NeedPermission, is PutOn.ByHand -> if (prev is PutOn.Working) Haptic.CLICK else null
            is PutOn.Working -> null
        }
    }

    /** Try again on a screen without faces was tapped (the tap itself plays [Haptic.CLICK]). */
    fun catalogRetried() {
        retried = true
    }

    /** The catalog screen as shown. Only a Try again that fails again rejects; opening the app offline does not. */
    fun catalog(next: CatalogState): Haptic? {
        val prev = catalog
        catalog = next
        if (prev == next || next is CatalogState.Loading) return null
        val after = retried
        retried = false
        return if (after && next is CatalogState.Missing) Haptic.FAILURE else null
    }
}
