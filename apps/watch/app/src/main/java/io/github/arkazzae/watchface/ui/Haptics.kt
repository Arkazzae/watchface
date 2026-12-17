package io.github.arkazzae.watchface.ui

import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.View
import io.github.arkazzae.watchface.BuildConfig
import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.push.PutOn
import io.github.arkazzae.watchface.push.Stage

/**
 * Every vibration the app makes. They are played through View.performHapticFeedback, so the watch's
 * own vibration setting decides whether anything is felt. Reduced motion does not change them.
 *
 * Scrolling the face list and the text screens with the bezel or crown is not here: the rotary
 * modifier of Wear Compose gives its own tick per step.
 */
enum class Haptic(val constant: Int) {
    /** The next face is reached while turning. */
    PAGE(HapticFeedbackConstants.SEGMENT_TICK),

    /** The same while turning fast; lighter, so a quick spin does not buzz. */
    PAGE_FAST(HapticFeedbackConstants.SEGMENT_FREQUENT_TICK),

    /** First or last face, and the person keeps turning. */
    END(HapticFeedbackConstants.GESTURE_THRESHOLD_ACTIVATE),

    /** "Put on" was taken. */
    PUT_ON(HapticFeedbackConstants.VIRTUAL_KEY),

    /** The face is on the watch. */
    SUCCESS(HapticFeedbackConstants.CONFIRM),

    /** It failed, or there is no connection. */
    FAILURE(HapticFeedbackConstants.REJECT),

    /** Any other button, the preview opening or closing, a pick from a list, Back during a download. */
    CLICK(HapticFeedbackConstants.CONTEXT_CLICK),
}

/** Plays [Haptic]s on a view. In debug builds each one is logged, so they can be counted on an emulator. */
class Haptics(private val view: View) {
    fun play(h: Haptic) {
        view.performHapticFeedback(h.constant)
        if (BuildConfig.DEBUG) Log.d("watchface", "haptic $h")
    }
}

/** One tick per face; the lighter one when the dial has gone into fast turning. */
fun pageHaptic(fast: Float) = if (fast > 0.3f) Haptic.PAGE_FAST else Haptic.PAGE

/**
 * The bump at the first or last face. It plays when the hand reaches the end of its give, and not
 * again until the hand has come back from it.
 */
class EndBump {
    private var atEnd = false

    /** [give] is how far the hand is past the end now (0 when it is not), [max] the most it can go. */
    fun update(give: Float, max: Float): Boolean {
        if (give >= max - 0.5f) {
            if (atEnd) return false
            atEnd = true
            return true
        }
        if (give < max / 2) atEnd = false
        return false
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
     * [next] is the put-on state as it is shown (after the hand finished its sweep), the moment it
     * appears. Back during a download gives its own click here, as the screen goes back to Idle.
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
