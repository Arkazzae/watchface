package io.github.arkazzae.watchface.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Shader
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.VectorGroup
import androidx.compose.ui.graphics.vector.VectorPath
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.res.vectorResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import androidx.wear.compose.foundation.rotary.rotaryScrollable
import java.io.File
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * An icon from res/drawable. The shape is drawn in [color]; the small orange mark that some icons carry
 * keeps its own colour unless [mark] says otherwise (on a light chip the whole icon turns dark).
 */
@Composable
fun Icon(id: Int, size: Float, modifier: Modifier = Modifier, color: Color = Ink.Text, mark: Color? = null) {
    val source = ImageVector.vectorResource(id)
    val image = remember(source, color, mark) { recolor(source, color, mark) }
    Image(rememberVectorPainter(image), contentDescription = null, modifier = modifier.size(size.u))
}

private fun recolor(source: ImageVector, color: Color, mark: Color?): ImageVector {
    val b = ImageVector.Builder(source.name, source.defaultWidth, source.defaultHeight, source.viewportWidth, source.viewportHeight)
    fun walk(group: VectorGroup) {
        for (node in group) {
            when (node) {
                is VectorPath -> {
                    val isMark = node.name == "mark"
                    val fill = when {
                        isMark && mark == null -> node.fill
                        isMark -> SolidColor(mark!!)
                        else -> SolidColor(color)
                    }
                    b.addPath(node.pathData, node.pathFillType, node.name, fill)
                }
                is VectorGroup -> walk(node)
            }
        }
    }
    walk(source.root)
    return b.build()
}

/**
 * The orange button that sits on the bottom edge of the round screen: a rounded top, cut by the circle.
 * The touch area is the whole band, well over 48 dp tall.
 */
@Composable
fun EdgeButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: Int? = null,
    enabled: Boolean = true,
) {
    val d = LocalDesign.current
    val shape = remember(d) { EdgeShape(d) }
    Box(
        modifier
            .offset(80.u, 376.u)
            .size(304.u, 100.u)
            .clip(shape)
            .background(Ink.Accent)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(bottom = 22.u),
        contentAlignment = Alignment.Center,
    ) {
        // The circle narrows the band towards the bottom; 244 is what is left there for icon and label.
        // A longer label shrinks a little before it would be cut.
        Row(
            Modifier.widthIn(max = 244.u),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.u),
        ) {
            if (icon != null) Icon(icon, 36f)
            FitText(text, textStyle(32f, 40f, 600), max = 32f, min = 25f, lines = 1, modifier = Modifier.weight(1f, fill = false))
        }
    }
}

/** Rounded top band intersected with the screen circle (inset 8), in the button's own coordinates. */
private class EdgeShape(private val d: Design) : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val r = d.px(56f)
        val band = Path().apply {
            addRoundRect(RoundRect(Rect(0f, 0f, size.width, size.height), CornerRadius(r), CornerRadius(r), CornerRadius.Zero, CornerRadius.Zero))
        }
        val c = d.px(232f)
        val circle = Path().apply { addOval(Rect(Offset(d.px(240f - 80f), d.px(240f - 376f)), c)) }
        return Outline.Generic(Path().apply { op(band, circle, PathOperation.Intersect) })
    }
}

/**
 * One line of text that shrinks from [max] towards [min] to fit. Face names come from the catalog in
 * the watch's language and can be long ("Czerwona strefa"); if even [min] is too wide, it wraps, at
 * [min], or, when [wrapAtMax] is set, at the largest size where no word has to be split (small tiles,
 * where two lines read better than tiny ones).
 */
@Composable
fun FitText(text: String, style: TextStyle, max: Float, min: Float, modifier: Modifier = Modifier, lines: Int = 2, wrapAtMax: Boolean = false) {
    val measurer = rememberTextMeasurer()
    val d = LocalDesign.current
    BoxWithConstraints(modifier, contentAlignment = Alignment.Center) {
        val width = constraints.maxWidth
        val fitted = remember(text, style, width, d) {
            var s = max
            while (s > min) {
                val w = measurer.measure(text, style.copy(fontSize = d.sp(s), lineHeight = d.sp(s * 1.25f)), maxLines = 1, softWrap = false).size.width
                if (w <= width) break
                s -= 1f
            }
            s
        }
        val oneLine = remember(text, style, width, fitted, d) {
            measurer.measure(text, style.copy(fontSize = d.sp(fitted)), maxLines = 1, softWrap = false).size.width <= width
        }
        // Wrapping: the largest size at which every word fits on its line and the text in [lines].
        val size = remember(text, style, width, oneLine, d) {
            if (oneLine || !wrapAtMax || lines < 2) return@remember fitted
            val words = text.split(' ')
            var s = max
            while (s > min) {
                val st = style.copy(fontSize = d.sp(s), lineHeight = d.sp(s * 1.25f))
                val widest = words.maxOf { measurer.measure(it, st, maxLines = 1, softWrap = false).size.width }
                val wrapped = measurer.measure(text, st, constraints = Constraints(maxWidth = width))
                if (widest <= width && wrapped.lineCount <= lines) break
                s -= 1f
            }
            s
        }
        val lh = style.lineHeight.value / style.fontSize.value
        BasicText(
            text,
            style = style.copy(fontSize = d.sp(size), lineHeight = (d.sp(size).value * lh).sp),
            maxLines = if (oneLine) 1 else lines,
            softWrap = !oneLine,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

// FaceFiles includes the face version in the filename and writes each preview once. Cache hits
// therefore need no disk access, even when the pager reuses a slot for a different face.
private data class PictureKey(val file: File, val diameter: Int)

/** Decoded previews, sized for where they are shown. A 480 px PNG for a 140 px tile wastes memory. */
private object Pictures {
    private val cache = object : LruCache<PictureKey, ImageBitmap>(24 * 1024 * 1024) {
        override fun sizeOf(key: PictureKey, value: ImageBitmap) = value.width * value.height * 4
    }

    fun cached(key: PictureKey): ImageBitmap? = cache.get(key)

    suspend fun load(key: PictureKey): ImageBitmap? = withContext(Dispatchers.IO) {
        cached(key)?.let { return@withContext it }
        val (file, diameter) = key
        if (!file.isFile) return@withContext null
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.path, bounds)
        var sample = 1
        while (bounds.outWidth / (sample * 2) >= diameter) sample *= 2
        val bmp = BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return@withContext null
        // Scale and crop once off the UI thread, not once per frame of a swipe.
        val dial = Bitmap.createBitmap(diameter, diameter, Bitmap.Config.ARGB_8888)
        val size = diameter.toFloat()
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
            shader = BitmapShader(bmp, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
                setLocalMatrix(Matrix().apply { setScale(size / bmp.width, size / bmp.height) })
            }
        }
        Canvas(dial).drawCircle(size / 2, size / 2, size / 2, paint)
        dial.asImageBitmap().also {
            it.prepareToDraw()
            cache.put(key, it)
        }
    }
}

/** Changing files replaces the bitmap immediately. [version] retries only missing pictures. */
@Composable
fun rememberPicture(file: File?, sizePx: Float, version: Int): ImageBitmap? {
    if (file == null) return null
    val diameter = sizePx.roundToInt().coerceAtLeast(1)
    val key = remember(file, diameter) { PictureKey(file, diameter) }
    val image = remember(key) { mutableStateOf(Pictures.cached(key)) }
    if (image.value == null) {
        LaunchedEffect(key, version) { image.value = Pictures.load(key) }
    }
    return image.value
}

private val dimMatrix = ColorMatrix().apply { setToSaturation(0.4f) }

/** The face picture inside a circle; a dark disc stands in until the picture is here. */
fun DrawScope.drawFace(image: ImageBitmap?, center: Offset, radius: Float, alpha: Float = 1f, dim: Boolean = false) {
    if (image == null) {
        drawCircle(Ink.Chip, radius, center, alpha = alpha)
    } else {
        val size = (radius * 2).roundToInt()
        drawImage(
            image,
            dstOffset = IntOffset((center.x - radius).roundToInt(), (center.y - radius).roundToInt()),
            dstSize = IntSize(size, size),
            alpha = alpha,
            colorFilter = if (dim) ColorFilter.colorMatrix(dimMatrix) else null,
        )
    }
}

/** A pie slice from [startDeg] over [sweepDeg], clockwise from twelve o'clock. */
fun wedge(center: Offset, radius: Float, startDeg: Float, sweepDeg: Float): Path = Path().apply {
    val bounds = Rect(center, radius * 1.5f)
    when (wedgeShape(sweepDeg)) {
        WedgeShape.EMPTY -> Unit
        // arcTo takes the sweep modulo 360, so a full turn would draw nothing: use the whole circle.
        WedgeShape.FULL -> addOval(bounds)
        WedgeShape.SLICE -> {
            moveTo(center.x, center.y)
            arcTo(bounds, startDeg - 90f, sweepDeg, false)
            close()
        }
    }
}

enum class WedgeShape { EMPTY, SLICE, FULL }

/** What a wedge of [sweepDeg] degrees covers, with room for float error near 0 and 360. */
fun wedgeShape(sweepDeg: Float) = when {
    sweepDeg <= 0.05f -> WedgeShape.EMPTY
    sweepDeg >= 359.9f -> WedgeShape.FULL
    else -> WedgeShape.SLICE
}

/** A face picture as an image element, for the smaller screens. */
@Composable
fun FacePicture(file: File?, size: Float, version: Int, modifier: Modifier = Modifier) {
    val d = LocalDesign.current
    val image = rememberPicture(file, d.px(size), version)
    androidx.compose.foundation.Canvas(modifier.size(size.u)) {
        drawFace(image, center, this.size.minDimension / 2)
    }
}

/**
 * A screen of text that scrolls with the crown and with a finger, and leaves room at the bottom for an
 * edge button. Text flows, so a large font scale pushes it down instead of over itself.
 */
@Composable
fun TextScreen(top: Float, bottomRoom: Float = 120f, content: @Composable ColumnScope.() -> Unit) {
    val scroll = rememberScrollState()
    val focus = remember { FocusRequester() }
    Column(
        Modifier
            .fillMaxSize()
            .rotaryScrollable(RotaryScrollableDefaults.behavior(scroll), focus)
            .verticalScroll(scroll)
            .padding(top = top.u, bottom = bottomRoom.u),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        content()
    }
    LaunchedEffect(Unit) { focus.requestFocus() }
}

/** Heading of a text screen; [status] makes TalkBack read it when the screen appears. */
@Composable
fun Heading(text: String, width: Float = 360f, size: Float = 34f, status: Boolean = false) {
    FitText(
        text,
        headingStyle(size),
        max = size,
        min = size * 0.8f,
        modifier = Modifier
            .width(width.u)
            .then(if (status) Modifier.semantics { liveRegion = LiveRegionMode.Polite } else Modifier),
    )
}

@Composable
fun Body(text: String, width: Float = 340f, color: Color = Ink.Body) {
    BasicText(text, style = bodyStyle(color), modifier = Modifier.width(width.u))
}

@Composable
fun Gap(h: Float) = Spacer(Modifier.height(h.u))
