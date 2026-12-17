package io.github.arkazzae.watchface.ui

import android.view.ViewConfiguration
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import io.github.arkazzae.watchface.R
import io.github.arkazzae.watchface.catalog.Category
import io.github.arkazzae.watchface.catalog.Face
import kotlinx.coroutines.delay
import java.io.File
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sign
import kotlin.math.sqrt

/**
 * Turning the page. [turn] is the angle of the hand in degrees: past 180 the next face shows, at 360
 * the page has turned. Finger drags, the crown and the bezel all feed [userTurn].
 */
@Stable
class Turner(internal val haptic: (Haptic) -> Unit) {
    var count by mutableIntStateOf(0)
    var idx by mutableIntStateOf(0)
    var turn by mutableFloatStateOf(0f)

    /** 0 at rest, 1 when turning fast: the dial recedes and the name grows. */
    var fast by mutableFloatStateOf(0f)

    /** The category shown while dragging along the position bar. */
    var ringLabel by mutableStateOf<String?>(null)

    /** Bumped by every input; restarts the frame loop and the snap timer. */
    var inputs by mutableIntStateOf(0)
    var held = false
    internal var velocity = 0f
    internal var lastInput = 0L
    internal var pending = 0f
    private val endBump = EndBump()

    /** One tick per face reached; lighter when turning fast. */
    fun tick() = haptic(pageHaptic(fast))

    val shown: Int get() = if (abs(turn) >= 180f) (idx + sign(turn).toInt()).coerceIn(0, max(0, count - 1)) else idx
    val neighbour: Int? get() = if (abs(turn) > 0.3f) (idx + sign(turn).toInt()).takeIf { it in 0 until count } else null

    fun jump(i: Int) {
        idx = i.coerceIn(0, max(0, count - 1))
        turn = 0f
        pending = 0f
    }

    /** Input in degrees. [smooth] spreads it over a few frames (bezel clicks come in big steps). */
    fun userTurn(deg: Float, smooth: Boolean = false) {
        val now = System.nanoTime() / 1_000_000
        val dt = max(8L, now - lastInput).toFloat()
        lastInput = now
        val inst = abs(deg) / dt * 1000f
        velocity = if (dt > 200f) inst * 0.4f else velocity * 0.6f + inst * 0.4f
        if (smooth) pending += deg else add(deg)
        inputs++
    }

    fun add(deg: Float) {
        if (count == 0) return
        val before = shown
        var t = turn + deg
        var i = idx
        // A little give at both ends, then it stops.
        if (t > 0 && i == count - 1) t = min(t, END_GIVE)
        if (t < 0 && i == 0) t = max(t, -END_GIVE)
        while (t >= 360f && i < count - 1) { i++; t -= 360f }
        while (t <= -360f && i > 0) { i--; t += 360f }
        idx = i
        turn = t
        if (shown != before) tick()
        // How far the hand is pushed past the first or last face.
        val give = when {
            t > 0 && i == count - 1 -> t
            t < 0 && i == 0 -> -t
            else -> 0f
        }
        if (endBump.update(give, END_GIVE)) haptic(Haptic.END)
    }

    /** Where a release should settle: the next page past half way, else back. */
    fun snapTarget(): Float = when {
        turn >= 180f && idx < count - 1 -> 360f
        turn <= -180f && idx > 0 -> -360f
        else -> 0f
    }

    fun settle(to: Float) {
        if (to >= 360f) idx = (idx + 1).coerceAtMost(count - 1)
        if (to <= -360f) idx = (idx - 1).coerceAtLeast(0)
        turn = 0f
    }
}

private const val END_GIVE = 36f

private fun ease(x: Float) = if (x < 0.5f) 4 * x * x * x else 1 - (-2 * x + 2).pow(3) / 2

/** Animates the hand to [to] (0 or a full turn either way) and lands on that page. */
suspend fun Turner.animateTo(to: Float, ms: Int, reduced: Boolean) {
    if (reduced || ms <= 1) {
        settle(to)
        return
    }
    val from = turn
    var start = -1L
    while (true) {
        val done = androidx.compose.runtime.withFrameMillis { now ->
            if (start < 0) start = now
            val x = ((now - start) / ms.toFloat()).coerceIn(0f, 1f)
            val before = shown
            turn = from + (to - from) * ease(x)
            if (shown != before) tick()
            x >= 1f
        }
        if (done) break
    }
    settle(to)
}

/** What the browse screen needs to know about the put-on flow for the face it shows. */
data class BrowseStatus(val putting: Float?, val onWatch: Boolean)

private const val CX = 240f
private const val CY = 176f
private const val RADIUS = 152f
private const val POS0 = 62f
private const val POSW = 56f

@Composable
fun BrowseScreen(
    faces: List<Face>,
    lang: String,
    turner: Turner,
    picture: (Face) -> File,
    pictures: Int,
    status: BrowseStatus,
    categoryName: (Category) -> String,
    onPutOn: (Face) -> Unit,
    onOpen: (Face) -> Unit,
    onList: () -> Unit,
) {
    val d = LocalDesign.current
    val reduced = LocalReducedMotion.current
    val context = LocalContext.current
    val n = faces.size
    turner.count = n
    if (n == 0) return
    val cur = faces[turner.idx.coerceIn(0, n - 1)]
    val shownFace = faces[turner.shown]
    val putting = status.putting
    val busy = putting != null

    // The frame loop: velocity decays, fast mode follows it, bezel steps are spread out.
    LaunchedEffect(turner.inputs, reduced) {
        var last = -1L
        while (true) {
            val keepGoing = androidx.compose.runtime.withFrameMillis { now ->
                val dt = if (last < 0) 16f else min(64f, (now - last).toFloat())
                last = now
                if (System.nanoTime() / 1_000_000 - turner.lastInput > 70) turner.velocity *= exp(-dt / 140f)
                if (turner.pending != 0f) {
                    val step = if (reduced) turner.pending else turner.pending * min(1f, dt / 60f)
                    turner.pending = if (abs(turner.pending - step) < 0.5f) 0f else turner.pending - step
                    turner.add(step)
                }
                val target = if (reduced) 0f else ((turner.velocity - 700f) / 900f).coerceIn(0f, 1f)
                var f = turner.fast + (target - turner.fast) * min(1f, dt / (if (target > turner.fast) 70f else 160f))
                if (f < 0.004f) f = 0f
                turner.fast = f
                f > 0f || turner.velocity > 30f || turner.pending != 0f
            }
            if (!keepGoing) break
        }
    }
    // Settle on a page after the input stops.
    LaunchedEffect(turner.inputs) {
        if (turner.inputs == 0) return@LaunchedEffect
        delay(260)
        while (turner.pending != 0f) delay(16)
        if (!turner.held) {
            val to = turner.snapTarget()
            turner.animateTo(to, if (to == 0f) 260 else 380, reduced)
        }
    }

    // Put-on progress: smooth between the steps the controller reports; in reduced motion it jumps.
    val prog by animateFloatAsState(putting ?: 0f, if (reduced || putting == null) tween(0) else tween(600), label = "progress")
    val morph by animateFloatAsState(if (busy) 1f else 0f, tween(if (reduced) 0 else 260), label = "morph")

    // Both neighbours are decoded ahead, so the next page is there the moment the hand starts.
    val curImg = rememberPicture(picture(cur), d.px(304f), pictures)
    val prevImg = rememberPicture(faces.getOrNull(turner.idx - 1)?.let(picture), d.px(304f), pictures)
    val nextImg = rememberPicture(faces.getOrNull(turner.idx + 1)?.let(picture), d.px(304f), pictures)
    val nb = turner.neighbour
    val nbImg = if (nb != null && nb > turner.idx) nextImg else prevImg

    val focus = remember { FocusRequester() }
    val pxPerDetent = remember { ViewConfiguration.get(context).scaledVerticalScrollFactor.coerceAtLeast(1f) }
    val f = turner.fast
    val big = !reduced && f > 0.01f

    // The gesture blocks below are started once and read these, so a page change, a new list or a
    // put-on starting in the middle of a drag does not restart them halfway through a gesture.
    val facesNow by rememberUpdatedState(faces)
    val busyNow by rememberUpdatedState(busy)
    val onOpenNow by rememberUpdatedState(onOpen)
    val categoryNameNow by rememberUpdatedState(categoryName)

    val ringModifier = Modifier.pointerInput(Unit) {
        awaitEachGesture {
            val down = awaitFirstDown(requireUnconsumed = true)
            if (busyNow || facesNow.size < 2 || !onRing(down.position, d)) return@awaitEachGesture
            down.consume()
            fun pick(p: Offset) {
                val list = facesNow
                val a = (Math.toDegrees(atan2((p.x - d.px(240f)).toDouble(), (d.px(240f) - p.y).toDouble())).toFloat() + 360f) % 360f
                val best = (((a - POS0) / POSW).coerceIn(0f, 1f) * (list.size - 1)).roundToInt()
                if (best != turner.idx || turner.turn != 0f) {
                    turner.jump(best)
                    turner.tick()
                    turner.inputs++
                }
                turner.ringLabel = list.getOrNull(best)?.category?.let(categoryNameNow)
            }
            try {
                pick(down.position)
                while (true) {
                    val ev = awaitPointerEvent()
                    val c = ev.changes.firstOrNull { it.id == down.id } ?: break
                    if (!c.pressed || busyNow || facesNow.size < 2) break
                    pick(c.position)
                    c.consume()
                }
            } finally {
                turner.ringLabel = null
            }
        }
    }

    Box(
        Modifier
            .fillMaxSize()
            .then(ringModifier)
            .onRotaryScrollEvent {
                if (!busy) turner.userTurn(it.verticalScrollPixels / pxPerDetent * DEG_PER_DETENT, smooth = true)
                true
            }
            .focusRequester(focus)
            .focusable(),
    ) {
        // Big name behind the dial while turning fast; sized so the whole name fits the round screen.
        if (big) BigName(shownFace.name(lang), f)

        Canvas(Modifier.fillMaxSize()) {
            val scale = 1f - 0.42f * f
            val c = Offset(d.px(CX), d.px(CY - 44f * f))
            val r = d.px(RADIUS) * scale
            if (putting != null) {
                drawFace(curImg, c, r, alpha = 0.28f, dim = true)
                clipPath(wedge(c, r, 0f, prog * 360f)) { drawFace(curImg, c, r) }
            } else {
                drawFace(curImg, c, r)
                if (nb != null) {
                    val t = turner.turn
                    val w = if (t > 0) wedge(c, r, 0f, t) else wedge(c, r, 360f + t, -t)
                    clipPath(w) { drawFace(nbImg, c, r) }
                }
            }
            // The hand: a short orange mark at twelve at rest, the full hand while turning or putting on.
            val handDeg = if (putting != null) prog * 360f else turner.turn
            val full = putting != null || abs(turner.turn) > 0.3f
            drawHand(d, Offset(d.px(CX), d.px(CY)), handDeg, RADIUS, if (full) 20f else -(RADIUS - 20f), 1f - f, hub = full)

            // Position bar on the crown side.
            if (putting == null && n > 1) {
                val track = Rect(Offset(d.px(240f), d.px(240f)), d.px(226f))
                val stroke = Stroke(d.px(7f), cap = StrokeCap.Round)
                drawArc(Ink.Track, POS0 - 90f, POSW, false, track.topLeft, track.size, style = stroke)
                val th = max(8f, POSW / n)
                val pos = (turner.idx + turner.turn / 360f).coerceIn(0f, (n - 1).toFloat())
                val pf = pos / (n - 1)
                drawArc(Ink.Text, POS0 + pf * (POSW - th) - 90f, th, false, track.topLeft, track.size, style = stroke)
            }
        }

        // The dial itself: tap to open, drag around it to turn.
        val label = when {
            status.onWatch -> stringResource(R.string.face_dial_on, cur.name(lang))
            else -> stringResource(R.string.face_dial, cur.name(lang))
        }
        val openLabel = stringResource(R.string.open_face, cur.name(lang))
        val nextLabel = stringResource(R.string.next_face)
        val prevLabel = stringResource(R.string.previous_face)
        var goTo by remember { mutableIntStateOf(0) }
        LaunchedEffect(goTo) {
            if (goTo == 0) return@LaunchedEffect
            val dir = goTo
            goTo = 0
            val target = turner.idx + dir
            if (target in 0 until n) turner.animateTo(if (dir > 0) 360f else -360f, 900, reduced)
        }
        Box(
            Modifier
                .offset(88.u, 24.u)
                .size(304.u)
                .clip(CircleShape)
                .semantics(mergeDescendants = true) {
                    contentDescription = "$label. $openLabel"
                    role = Role.Button
                    onClick(openLabel) { if (!busy) onOpen(cur); true }
                    if (!busy) {
                        customActions = listOfNotNull(
                            CustomAccessibilityAction(nextLabel) { goTo = 1; true }.takeIf { turner.idx < n - 1 },
                            CustomAccessibilityAction(prevLabel) { goTo = -1; true }.takeIf { turner.idx > 0 },
                        )
                    }
                }
                .pointerInput(Unit) {
                    awaitEachGesture {
                        val down = awaitFirstDown()
                        if (busyNow) return@awaitEachGesture
                        val centre = Offset(size.width / 2f, size.height / 2f)
                        fun angle(p: Offset) = Math.toDegrees(atan2((p.x - centre.x).toDouble(), (centre.y - p.y).toDouble())).toFloat()
                        var a = angle(down.position)
                        var moved = false
                        var tapped = false
                        turner.held = true
                        try {
                            while (true) {
                                val ev = awaitPointerEvent()
                                val c = ev.changes.firstOrNull { it.id == down.id } ?: break
                                if (!c.pressed) {
                                    tapped = !moved && !c.isConsumed
                                    break
                                }
                                // Putting on began meanwhile: the dial now shows progress, stop turning.
                                if (busyNow) break
                                if (!moved && (c.position - down.position).getDistance() > viewConfiguration.touchSlop) moved = true
                                if (moved) {
                                    val na = angle(c.position)
                                    var da = na - a
                                    if (da > 180f) da -= 360f
                                    if (da < -180f) da += 360f
                                    a = na
                                    turner.userTurn(da)
                                    c.consume()
                                }
                            }
                        } finally {
                            // Also when the gesture is cut off, or nothing would settle on a page again.
                            turner.held = false
                            if (moved) turner.inputs++
                        }
                        val list = facesNow
                        if (tapped && !busyNow && abs(turner.turn) < 1f && turner.fast < 0.05f) {
                            list.getOrNull(turner.idx)?.let(onOpenNow)
                        }
                    }
                },
        )

        turner.ringLabel?.let { cat ->
            Box(Modifier.offset(0.u, 176.u - 26.u).width(480.u), contentAlignment = Alignment.Center) {
                BasicText(
                    cat,
                    style = textStyle(30f, 36f, 600),
                    modifier = Modifier
                        .clip(RoundedCornerShape(40.u))
                        .background(Ink.Chip)
                        .padding(horizontal = 26.u, vertical = 10.u),
                )
            }
        }

        // Name under the dial; it fades from one face to the next.
        if (!big) {
            Crossfade(shownFace.name(lang), Modifier.offset(120.u, 334.u).size(240.u, 40.u), tween(if (reduced) 0 else 180), label = "name") { name ->
                FitText(name, textStyle(32f, 40f, 600, tracking = -0.01f), max = 32f, min = 24f, lines = 1, modifier = Modifier.fillMaxSize().clearAndSetSemantics { })
            }
        }

        // All faces, and "x of n".
        if (!busy) {
            val listLabel = stringResource(R.string.all_faces)
            val a = max(0f, 1f - 2f * f)
            TouchTarget(80f, 320f, 96f, Modifier.graphicsLayer { alpha = a }, listLabel, onList) {
                Box(Modifier.size(60.u).clip(CircleShape).background(Ink.Chip), contentAlignment = Alignment.Center) {
                    Icon(R.drawable.ic_all_faces_small, 32f)
                }
            }
            BasicText(
                stringResource(R.string.position, turner.shown + 1, n),
                style = textStyle(24f, 30f, 400, Ink.Muted),
                maxLines = 1,
                modifier = Modifier.offset(356.u, 305.u).width(88.u).graphicsLayer { alpha = a }.clearAndSetSemantics { },
            )
        }

        when {
            busy -> {
                val pct = ((putting ?: 0f) * 100).roundToInt()
                val desc = stringResource(R.string.putting_on_progress, cur.name(lang), pct)
                BasicText(
                    stringResource(R.string.putting_on),
                    style = textStyle(28f, 34f, 400, Ink.Muted),
                    modifier = Modifier
                        .offset(90.u, 396.u)
                        .width(300.u)
                        .graphicsLayer { alpha = morph }
                        .semantics { contentDescription = desc; liveRegion = LiveRegionMode.Polite },
                )
                if (morph < 0.99f) EdgeButton(stringResource(R.string.put_on), {}, icon = R.drawable.ic_put_on, squash = morph, enabled = false)
            }
            status.onWatch && nb == null -> Row(
                Modifier.offset(100.u, 384.u).size(280.u, 60.u).graphicsLayer { alpha = 1f - f },
                horizontalArrangement = Arrangement.spacedBy(10.u, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(R.drawable.ic_check, 32f)
                BasicText(stringResource(R.string.on_your_watch), style = textStyle(28f, 34f, 500), maxLines = 1)
            }
            else -> EdgeButton(
                stringResource(R.string.put_on),
                { if (abs(turner.turn) < 1f) onPutOn(cur) },
                icon = R.drawable.ic_put_on,
                alpha = 1f - 0.85f * f,
            )
        }
    }
    LaunchedEffect(Unit) { focus.requestFocus() }
}

/** Degrees the hand moves per bezel click: three clicks turn one page. */
private const val DEG_PER_DETENT = 120f

private fun onRing(p: Offset, d: Design): Boolean {
    val x = p.x - d.px(240f)
    val y = d.px(240f) - p.y
    val r = hypot(x, y) / d.unitPx
    val a = (Math.toDegrees(atan2(x.toDouble(), y.toDouble())).toFloat() + 360f) % 360f
    return r in 196f..250f && a in (POS0 - 6f)..(POS0 + POSW + 6f)
}

/** The face name, large, while turning fast. */
@Composable
private fun BigName(name: String, f: Float) {
    val d = LocalDesign.current
    val measurer = rememberTextMeasurer()
    val base = textStyle(100f, 100f, 700, tracking = -0.03f)
    // Port of fitName: the size at which the whole name fits the circle at y 300.
    val fit = remember(name, d, LocalDensity.current.fontScale) {
        val w100 = measurer.measure(name, base, maxLines = 1, softWrap = false).size.width / d.unitPx * 0.97f + 10f
        var size = 170f
        repeat(6) {
            val half = max(abs(300f - 0.36f * size - 240f), abs(300f + 0.36f * size - 240f))
            val room = 2f * sqrt(max(0f, 240f * 240f - half * half)) - 76f
            size = min(170f, room / w100 * 100f)
        }
        size
    }
    val size = 32f + (fit - 32f) * f
    val y = 354f + (300f - 354f) * f
    val weight = (600 + (100 * f / 25f).roundToInt() * 25).coerceIn(600, 700)
    Box(Modifier.fillMaxSize().clearAndSetSemantics { }) {
        BasicText(
            name,
            style = textStyle(size, size, weight, tracking = -0.01f - 0.02f * f).copy(fontWeight = FontWeight(weight), letterSpacing = (-0.01f - 0.02f * f).em),
            maxLines = 1,
            softWrap = false,
            modifier = Modifier
                .width(480.u)
                .offset(0.u, (y - size / 2f).u),
        )
    }
}

/**
 * A round button whose drawing is [visual] units wide, centred at ([cx], [cy]). The touch area grows to
 * 48 dp where the design is smaller than that on a given screen.
 */
@Composable
fun TouchTarget(cx: Float, cy: Float, visual: Float, modifier: Modifier, label: String, onClick: () -> Unit, content: @Composable () -> Unit) {
    val d = LocalDesign.current
    val density = LocalDensity.current
    val sizeUnits = max(visual, with(density) { 48.dp.toPx() } / d.unitPx)
    Box(
        modifier
            .offset((cx - sizeUnits / 2).u, (cy - sizeUnits / 2).u)
            .size(sizeUnits.u)
            .clip(CircleShape)
            .clickable(role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { content() }
}
