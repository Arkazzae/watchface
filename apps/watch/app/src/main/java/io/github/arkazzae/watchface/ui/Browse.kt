package io.github.arkazzae.watchface.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.MutatePriority
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.FlingBehavior
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitVerticalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.verticalDrag
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.pager.HorizontalPager
import androidx.wear.compose.foundation.pager.PagerDefaults
import androidx.wear.compose.foundation.pager.PagerState
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import io.github.arkazzae.watchface.R
import io.github.arkazzae.watchface.catalog.Face
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import java.io.File
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * One scroll position for swipes, the side track and the crown. Only the face and its name
 * move. Actions stay put and always refer to the page that has come to rest.
 */
@Composable
fun BrowseScreen(
    faces: List<Face>,
    variants: Map<String, List<Face>>,
    lang: String,
    pager: PagerState,
    selected: Int,
    onSelect: (Face) -> Unit,
    onColor: (Face) -> Unit,
    picture: (Face) -> File,
    ambient: suspend (Face) -> File?,
    pictures: Int,
    putting: Float?,
    onWatchId: String?,
    active: Boolean,
    onPutOn: (Face) -> Unit,
    onList: () -> Unit,
) {
    val haptics = LocalHaptics.current
    val feedback = remember(pager) { PageFeedback(pager.settledPage) }
    val select by rememberUpdatedState(onSelect)
    val pages by rememberUpdatedState(faces)
    val selectedNow by rememberUpdatedState(selected)
    val enabled = active && putting == null
    val current = faces[pager.settledPage]

    // A list pick or a late answer from the watch is silent. Do not cut off a user's swipe.
    LaunchedEffect(pager, selected) {
        if (selected != pager.settledPage && !pager.isScrollInProgress) {
            feedback.settled(selected, userInitiated = false)
            pager.scrollToPage(selected)
        }
    }
    LaunchedEffect(pager, enabled) {
        snapshotFlow { pager.settledPage }.collect { page ->
            feedback.settled(page, userInitiated = enabled)?.let {
                haptics?.play(it)
            }
            if (enabled && page != selectedNow) select(pages[page])
        }
    }

    // Keep Wear's critically damped spring, but finish when the remaining movement is under
    // a pixel. Otherwise the watch delays the tick and the button for invisible motion.
    val snap = PagerDefaults.snapFlingBehavior(
        pager, snapAnimationSpec = spring(stiffness = 2000f, visibilityThreshold = 0.75f),
    )
    val side = if (enabled && faces.size > 1) Modifier.sideTrack(pager, snap) else Modifier
    Box(Modifier.fillMaxSize().then(side)) {
        val rotary = if (enabled) RotaryScrollableDefaults.snapBehavior(pager, hapticFeedbackEnabled = false) else null
        HorizontalPager(
            state = pager,
            modifier = Modifier.fillMaxSize(),
            key = { faces[it].pageKey },
            beyondViewportPageCount = 1,
            flingBehavior = snap,
            userScrollEnabled = enabled,
            rotaryScrollableBehavior = rotary,
        ) { i ->
            val face = faces[i]
            FacePage(face, lang, i, pager, picture(face), pictures, ambient, enabled, face.id == onWatchId)
        }

        if (putting == null) {
            if (faces.size > 1) PositionTrack(pager, faces.size)
            val label = stringResource(R.string.all_faces)
            TouchTarget(80f, 320f, 96f, Modifier, label, { if (enabled && !pager.isScrollInProgress) onList() }) {
                Box(Modifier.size(60.u).clip(CircleShape).background(Ink.Chip), contentAlignment = Alignment.Center) {
                    Icon(R.drawable.ic_all_faces_small, 32f)
                }
            }
            val colors = variants.getValue(current.pageKey)
            if (colors.size > 1) {
                ColorButton(colors, current, lang, picture, pictures) { choice ->
                    if (enabled && !pager.isScrollInProgress && current.id == faces[pager.settledPage].id) {
                        onColor(choice)
                    }
                }
            } else PageNumber(pager)
        }

        when {
            putting != null -> InstallProgress(current.name(lang), putting)
            current.id == onWatchId -> Row(
                Modifier.offset(100.u, 384.u).size(280.u, 60.u),
                horizontalArrangement = Arrangement.spacedBy(10.u, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(R.drawable.ic_check, 32f)
                FitText(
                    stringResource(R.string.on_your_watch), textStyle(28f, 34f, 500),
                    max = 28f, min = 20f, lines = 1, modifier = Modifier.weight(1f, fill = false),
                )
            }
            else -> EdgeButton(
                stringResource(R.string.put_on),
                { if (!pager.isScrollInProgress && current.id == faces[pager.settledPage].id) onPutOn(current) },
                icon = R.drawable.ic_put_on,
                enabled = enabled,
            )
        }
    }
}

/** A single 48 dp target cycles colors without shrinking the preview or adding a second pager. */
@Composable
private fun ColorButton(
    colors: List<Face>,
    current: Face,
    lang: String,
    picture: (Face) -> File,
    pictures: Int,
    onPick: (Face) -> Unit,
) {
    val index = colors.indexOf(current)
    val next = colors[(index + 1) % colors.size]
    val d = LocalDesign.current
    // Warm just the next preview so the first tap usually needs no decoding.
    rememberPicture(picture(next), d.px(304f), pictures)
    val label = stringResource(R.string.change_color, current.variant!!.color(lang), next.variant!!.color(lang))
    val actions = Modifier.semantics {
        customActions = colors.filter { it != current }.map { choice ->
            CustomAccessibilityAction(choice.name(lang)) { onPick(choice); true }
        }
    }
    TouchTarget(400f, 320f, 96f, actions, label, { onPick(next) }) {
        Canvas(Modifier.size(60.u)) {
            drawCircle(Ink.Chip)
            val sweep = 360f / colors.size
            val gap = minOf(10f, sweep / 5f)
            val ring = Rect(center, d.px(22f))
            colors.forEachIndexed { i, face ->
                drawArc(
                    Color(face.variant!!.swatch), -90f + i * sweep + gap / 2f, sweep - gap, false,
                    ring.topLeft, ring.size, style = Stroke(d.px(7f)),
                )
            }
            drawCircle(Color(current.variant.swatch), d.px(13f))
        }
    }
}

@Composable
private fun PageNumber(pager: PagerState) {
    BasicText(
        stringResource(R.string.position, pager.currentPage + 1, pager.pageCount),
        style = textStyle(24f, 30f, 400, Ink.Muted),
        maxLines = 1,
        modifier = Modifier.offset(350.u, 305.u).width(92.u).background(Ink.Black, CircleShape).clearAndSetSemantics { },
    )
}

/**
 * Read vertical motion in screen coordinates. Attaching the gesture to a moving page makes its
 * touch region slide out from under the finger. A tap or horizontal swipe is left to the pager.
 */
private fun Modifier.sideTrack(pager: PagerState, snap: FlingBehavior) = pointerInput(pager, snap) {
    coroutineScope {
        awaitEachGesture {
            val down = awaitFirstDown(requireUnconsumed = false)
            if (down.position.x < size.width * 0.84f || down.position.y !in size.height * 0.25f..size.height * 0.75f) {
                return@awaitEachGesture
            }
            val tracker = VelocityTracker()
            tracker.addPosition(down.uptimeMillis, down.position)
            var overSlop = 0f
            val start = awaitVerticalTouchSlopOrCancellation(down.id) { change, over ->
                overSlop = over
                change.consume()
            } ?: return@awaitEachGesture

            // The track spans half the display. Keep the same pager scroll mutation through
            // release so there is no intermediate settled page or second haptic.
            // Only the latest finger position matters if several moves arrive in one frame.
            val positions = Channel<Float>(Channel.CONFLATED)
            var distance = overSlop
            var velocity = 0f
            launch {
                pager.scroll(MutatePriority.UserInput) {
                    var applied = 0f
                    for (position in positions) {
                        scrollBy((position - applied) * 2.5f)
                        applied = position
                    }
                    with(snap) { performFling(velocity) }
                }
            }
            try {
                positions.trySend(distance)
                tracker.addPosition(start.uptimeMillis, start.position)
                val released = verticalDrag(start.id) { change ->
                    tracker.addPosition(change.uptimeMillis, change.position)
                    distance += change.position.y - change.previousPosition.y
                    positions.trySend(distance)
                    change.consume()
                }
                if (released) {
                    currentEvent.changes.firstOrNull { !it.pressed }?.let {
                        tracker.addPosition(it.uptimeMillis, it.position)
                    }
                    velocity = tracker.calculateVelocity().y
                }
            } finally {
                positions.close()
            }
        }
    }
}

@Composable
private fun FacePage(
    face: Face,
    lang: String,
    index: Int,
    pager: PagerState,
    picture: File,
    pictures: Int,
    ambient: suspend (Face) -> File?,
    enabled: Boolean,
    onWatch: Boolean,
) {
    val name = face.name(lang)
    val reduced = LocalReducedMotion.current
    val scope = rememberCoroutineScope()
    val haptics = LocalHaptics.current
    val canPreview = enabled && face.ambient != null
    var dim by remember(face.key, canPreview) { mutableStateOf(false) }
    var dimFile by remember(face.key) { mutableStateOf<File?>(null) }
    if (dim) LaunchedEffect(pager.settledPage) {
        if (pager.settledPage != index) {
            dim = false
        } else if (dimFile == null) {
            dimFile = ambient(face)
            if (dimFile == null) dim = false
        }
    }
    // Keep the lit face visible until the always-on bitmap has finished decoding.
    val diameter = LocalDesign.current.px(304f)
    val normal = rememberPicture(picture, diameter, pictures)
    val ambientImage = rememberPicture(dimFile, diameter, pictures)
    val showingDim = dim && ambientImage != null
    val label = stringResource(if (onWatch) R.string.face_dial_on else R.string.face_dial, name)
    val position = stringResource(R.string.position, index + 1, pager.pageCount)
    val next = stringResource(R.string.next_face)
    val prev = stringResource(R.string.previous_face)
    val preview = stringResource(if (showingDim) R.string.preview_normal else R.string.preview_ambient)
    fun go(page: Int): Boolean {
        scope.launch { if (reduced) pager.scrollToPage(page) else pager.animateScrollToPage(page) }
        return true
    }

    // A tap on an active dial does nothing. Hold for the always-on artwork, in the same bounds.
    val hold = if (!canPreview) Modifier else Modifier.pointerInput(face.key, pager) {
        detectTapGestures(
            onLongPress = {
                if (!pager.isScrollInProgress && pager.settledPage == index) {
                    dim = !dim
                    haptics?.play(Haptic.CLICK)
                }
            },
            onTap = { dim = false },
        )
    }
    Box(
        Modifier.fillMaxSize().semantics(mergeDescendants = true) {
            contentDescription = "$label. $position"
            if (enabled) customActions = listOfNotNull(
                CustomAccessibilityAction(next) { go(index + 1) }.takeIf { index < pager.pageCount - 1 },
                CustomAccessibilityAction(prev) { go(index - 1) }.takeIf { index > 0 },
                CustomAccessibilityAction(preview) { dim = !dim; true }.takeIf { canPreview },
            )
        },
    ) {
        Canvas(Modifier.offset(88.u, 24.u).size(304.u).then(hold)) {
            drawFace(if (showingDim) ambientImage else normal, center, size.minDimension / 2)
        }
        FitText(
            name, textStyle(32f, 40f, 600, tracking = -0.01f), max = 32f, min = 24f, lines = 1,
            // Fade before the moving text crosses the list button or counter.
            modifier = Modifier.offset(120.u, 332.u).size(240.u, 40.u).graphicsLayer {
                compositingStrategy = CompositingStrategy.ModulateAlpha
                alpha = (1f - 4f * abs(pager.currentPage - index + pager.currentPageOffsetFraction)).coerceIn(0f, 1f)
            }.clearAndSetSemantics { },
        )
    }
}

/** Read the fractional position only at draw time. */
@Composable
private fun PositionTrack(pager: PagerState, count: Int) {
    val d = LocalDesign.current
    Canvas(Modifier.fillMaxSize()) {
        val track = Rect(center, d.px(226f))
        val stroke = Stroke(d.px(7f), cap = StrokeCap.Round)
        val thumb = max(8f, 56f / count)
        val fraction = ((pager.currentPage + pager.currentPageOffsetFraction) / (count - 1)).coerceIn(0f, 1f)
        drawArc(Ink.Track, -28f, 56f, false, track.topLeft, track.size, style = stroke)
        drawArc(Ink.Text, -28f + fraction * (56f - thumb), thumb, false, track.topLeft, track.size, style = stroke)
    }
}

@Composable
private fun InstallProgress(name: String, progress: Float) {
    val d = LocalDesign.current
    val amount by animateFloatAsState(progress, tween(if (LocalReducedMotion.current) 0 else 120), label = "progress")
    val pct = (progress * 100).roundToInt()
    val label = stringResource(R.string.putting_on_progress, name, pct)
    BasicText(
        stringResource(R.string.putting_on),
        style = textStyle(28f, 34f, 400, Ink.Muted),
        modifier = Modifier.offset(90.u, 386.u).width(300.u).semantics {
            contentDescription = label
            liveRegion = LiveRegionMode.Polite
        },
    )
    Canvas(Modifier.offset(172.u, 434.u).size(136.u, 6.u)) {
        drawLine(Ink.Track, Offset.Zero, Offset(size.width, 0f), d.px(6f), StrokeCap.Round)
        if (amount > 0f) drawLine(Ink.Text, Offset.Zero, Offset(size.width * amount, 0f), d.px(6f), StrokeCap.Round)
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
