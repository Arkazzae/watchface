package io.github.arkazzae.watchface.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import io.github.arkazzae.watchface.R
import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.push.Failure
import java.io.File

/** S06: said before the system permission dialog, which appears only once. */
@Composable
fun ExplainScreen(name: String, picture: File, pictures: Int, onContinue: () -> Unit) {
    Box(Modifier.fillMaxSize()) {
        TextScreen(top = 40f) {
            FacePicture(picture, 112f, pictures)
            Gap(14f)
            Heading(stringResource(R.string.explain_title))
            Gap(12f)
            Body(stringResource(R.string.explain_body, name), width = 348f)
        }
        EdgeButton(stringResource(R.string.continue_), onContinue)
    }
}

/** S07: the face is on. */
@Composable
fun DoneScreen(name: String, picture: File, pictures: Int, onOk: () -> Unit) {
    Box(Modifier.fillMaxSize()) {
        TextScreen(top = 40f) {
            FacePicture(picture, 160f, pictures)
            Gap(14f)
            Heading(stringResource(R.string.done_title, name), width = 400f, status = true)
            Gap(12f)
            Body(stringResource(R.string.done_body))
        }
        EdgeButton(stringResource(R.string.ok), onOk)
    }
}

/** S08: the app may not set the face, so show how to do it on the watch face itself. */
@Composable
fun ByHandScreen(name: String, picture: File, pictures: Int, onShow: () -> Unit) {
    val d = LocalDesign.current
    Box(Modifier.fillMaxSize()) {
        TextScreen(top = 50f) {
            Heading(stringResource(R.string.by_hand_title), status = true)
            Gap(24f)
            Box(Modifier.size(480.u, 112.u).clearAndSetSemantics { }) {
                Canvas(Modifier.offset(84.u, 0.u).size(112.u)) {
                    drawCircle(Ink.Well, d.px(54f))
                    drawCircle(Ink.Outline, d.px(54f), style = Stroke(d.px(3f)))
                }
                Icon(R.drawable.ic_touch_and_hold, 48f, Modifier.offset(116.u, 32.u))
                Icon(R.drawable.ic_next, 48f, Modifier.offset(216.u, 32.u), color = Ink.Muted)
                FacePicture(picture, 112f, pictures, Modifier.offset(284.u, 0.u))
            }
            Gap(16f)
            Row(Modifier.width(480.u)) {
                BasicText(stringResource(R.string.by_hand_hold), style = textStyle(26f, 32f), modifier = Modifier.offset(44.u, 0.u).width(184.u))
                BasicText(stringResource(R.string.by_hand_pick, name), style = textStyle(26f, 32f), modifier = Modifier.offset(68.u, 0.u).width(184.u))
            }
        }
        EdgeButton(stringResource(R.string.show_my_face), onShow)
    }
}

/**
 * S09. With saved faces it lists up to three that can still go on; on a first start with no connection
 * there are none, and the button tries again.
 */
@Composable
fun OfflineScreen(saved: List<Face>, lang: String, picture: (Face) -> File, pictures: Int, onPick: (Face) -> Unit, onRetry: (() -> Unit)?) {
    Box(Modifier.fillMaxSize()) {
        TextScreen(top = 28f) {
            Icon(R.drawable.ic_offline, 48f, color = Ink.Muted)
            Gap(8f)
            Heading(stringResource(R.string.offline_title), status = true)
            Gap(6f)
            Body(stringResource(if (saved.isEmpty()) R.string.offline_none else R.string.offline_saved))
            if (saved.isNotEmpty()) {
                Gap(20f)
                Row(horizontalArrangement = Arrangement.spacedBy(12.u)) {
                    saved.take(3).forEach { face ->
                        val name = face.name(lang)
                        Column(
                            Modifier
                                .width(120.u)
                                .clickable(role = Role.Button) { onPick(face) }
                                .semantics(mergeDescendants = true) { contentDescription = name; role = Role.Button },
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.u),
                        ) {
                            FacePicture(picture(face), 112f, pictures)
                            FitText(name, textStyle(26f, 32f, 500), max = 26f, min = 20f, lines = 2, wrapAtMax = true, modifier = Modifier.width(120.u).clearAndSetSemantics { })
                        }
                    }
                }
            }
        }
        if (onRetry != null) EdgeButton(stringResource(R.string.try_again), onRetry, icon = R.drawable.ic_try_again)
    }
}

/** S10: the face did not arrive or did not go on. The lit part shows how far it got. */
@Composable
fun FailedScreen(name: String, why: Failure, at: Float, picture: File, pictures: Int, onRetry: () -> Unit) {
    val d = LocalDesign.current
    val image = rememberPicture(picture, d.px(140f), pictures)
    val title = when (why) {
        Failure.NOT_ACCEPTED, Failure.INSTALL -> stringResource(R.string.not_on_title, name)
        else -> stringResource(R.string.failed_title, name)
    }
    val body = stringResource(
        when (why) {
            Failure.DROPPED -> R.string.fail_dropped
            Failure.SERVER -> R.string.fail_server
            Failure.CHECK -> R.string.fail_check
            Failure.SPACE -> R.string.fail_space
            Failure.SAVE -> R.string.fail_save
            Failure.NOT_ACCEPTED -> R.string.fail_not_accepted
            Failure.INSTALL -> R.string.fail_install
        },
    )
    Box(Modifier.fillMaxSize()) {
        TextScreen(top = 30f) {
            Canvas(Modifier.size(480.u, 150.u).clearAndSetSemantics { }) {
                val c = Offset(d.px(240f), d.px(76f))
                val r = d.px(70f)
                drawFace(image, c, r, alpha = 0.28f, dim = true)
                clipPath(wedge(c, r, 0f, at * 360f)) { drawFace(image, c, r) }
            }
            Gap(12f)
            Heading(title, width = 400f, status = true)
            Gap(10f)
            Body(body)
        }
        EdgeButton(stringResource(R.string.try_again), onRetry, icon = R.drawable.ic_try_again)
    }
}

/** First start while waiting for the catalog. Only the small track needs a redraw. */
@Composable
fun LoadingScreen() {
    val d = LocalDesign.current
    val spin = if (LocalReducedMotion.current) null else rememberInfiniteTransition(label = "loading")
        .animateFloat(0f, 360f, infiniteRepeatable(tween(1400, easing = LinearEasing), RepeatMode.Restart), label = "spin")
    Box(Modifier.fillMaxSize()) {
        Canvas(Modifier.offset(177.u, 113.u).size(126.u)) {
            val bounds = Rect(center, d.px(56f))
            val stroke = Stroke(d.px(7f), cap = StrokeCap.Round)
            drawCircle(Ink.Track, d.px(56f), style = stroke)
            drawArc(Ink.Text, (spin?.value ?: 0f) - 90f, 84f, false, bounds.topLeft, bounds.size, style = stroke)
        }
        Column(Modifier.fillMaxSize().offset(0.u, 290.u), horizontalAlignment = Alignment.CenterHorizontally) {
            BasicText(stringResource(R.string.loading), style = textStyle(28f, 34f, 400, Ink.Muted))
        }
    }
}

/** A heading, a line of text and one button: catalog problems and the update notice. */
@Composable
fun MessageScreen(title: String, body: String, button: String?, onButton: () -> Unit, retryIcon: Boolean = false) {
    Box(Modifier.fillMaxSize()) {
        TextScreen(top = 110f) {
            Heading(title, status = true)
            Gap(12f)
            Body(body)
        }
        if (button != null) EdgeButton(button, onButton, icon = if (retryIcon) R.drawable.ic_try_again else null)
    }
}
