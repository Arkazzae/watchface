package io.github.arkazzae.watchface.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import io.github.arkazzae.watchface.R

object Ink {
    val Black = Color(0xFF000000)
    val Text = Color(0xFFF8F8F5)
    val Body = Color(0xFFD6D8D4)
    val Muted = Color(0xFFB9BCB8)
    val Accent = Color(0xFFC55836)
    val Chip = Color(0xFF202323)
    val Track = Color(0xFF3A3D3C)
    val Hand = Color(0xFFE0623A)
    val HandEdge = Color(0xFF141616)
    val Outline = Color(0xFF8C908D)
    val Well = Color(0xFF1B1D1D)
}

/**
 * The design is drawn on a 480 px round screen. Every number from it goes through here, so the layout
 * follows the real screen size. Text sizes become sp, so the system font scale still applies.
 */
class Design(val unitPx: Float, private val density: Float) {
    fun dp(v: Float): Dp = (v * unitPx / density).dp
    fun sp(v: Float): TextUnit = (v * unitPx / density).sp
    fun px(v: Float): Float = v * unitPx
}

val LocalDesign = staticCompositionLocalOf { Design(1f, 1f) }

/** True when the system asks for less motion (animations off). */
val LocalReducedMotion = staticCompositionLocalOf { false }

/** Null in previews and tests, where nothing vibrates. */
val LocalHaptics = staticCompositionLocalOf<Haptics?> { null }

val Number.u: Dp
    @Composable @ReadOnlyComposable
    get() = LocalDesign.current.dp(toFloat())

val Number.tu: TextUnit
    @Composable @ReadOnlyComposable
    get() = LocalDesign.current.sp(toFloat())

// Instrument Sans is variable; each weight is its own instance, so fast turning can step from 600 to 700.
@OptIn(ExperimentalTextApi::class)
val Instrument = FontFamily(
    listOf(400, 500, 600, 625, 650, 675, 700).map {
        Font(R.font.instrument_sans, FontWeight(it), variationSettings = FontVariation.Settings(FontVariation.weight(it)))
    },
)

@Composable
@ReadOnlyComposable
fun textStyle(size: Float, line: Float, weight: Int = 400, color: Color = Ink.Text, tracking: Float = 0f, align: TextAlign = TextAlign.Center) =
    TextStyle(
        fontFamily = Instrument,
        fontSize = size.tu,
        lineHeight = line.tu,
        fontWeight = FontWeight(weight),
        color = color,
        letterSpacing = tracking.em,
        textAlign = align,
        lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None),
    )

/** Headings: 34 on 40, semibold. */
@Composable
@ReadOnlyComposable
fun headingStyle(size: Float = 34f) = textStyle(size, size + 6f, 600, tracking = -0.01f)

/** Body copy under a heading. */
@Composable
@ReadOnlyComposable
fun bodyStyle(color: Color = Ink.Body) = textStyle(28f, 35f, 400, color)
