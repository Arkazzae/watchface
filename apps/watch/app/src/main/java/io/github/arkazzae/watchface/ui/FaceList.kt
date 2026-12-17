package io.github.arkazzae.watchface.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import androidx.wear.compose.foundation.rotary.rotaryScrollable
import io.github.arkazzae.watchface.R
import io.github.arkazzae.watchface.catalog.Category
import io.github.arkazzae.watchface.catalog.Face
import java.io.File
import kotlin.math.abs
import kotlin.math.max

fun categoryIcon(c: Category?): Int = when (c) {
    null -> R.drawable.ic_all_faces_small
    Category.GAMING -> R.drawable.ic_category_gaming
    Category.SCI_FI -> R.drawable.ic_category_sci_fi
    Category.FANTASY -> R.drawable.ic_category_fantasy
    Category.USEFUL -> R.drawable.ic_category_useful
    Category.SPORT -> R.drawable.ic_category_sport
    Category.CLASSIC -> R.drawable.ic_category_classic
}

@Composable
fun categoryName(c: Category): String = stringResource(
    when (c) {
        Category.GAMING -> R.string.category_gaming
        Category.SCI_FI -> R.string.category_sci_fi
        Category.FANTASY -> R.string.category_fantasy
        Category.USEFUL -> R.string.category_useful
        Category.SPORT -> R.string.category_sport
        Category.CLASSIC -> R.string.category_classic
    },
)

/** All faces (S03, S03b): two columns, tiles shrink towards the top and bottom edge of the circle. */
@Composable
fun FaceListScreen(
    faces: List<Face>,
    lang: String,
    filter: Category?,
    onWatchId: String?,
    picture: (Face) -> File,
    pictures: Int,
    onPick: (Face) -> Unit,
    onCategory: () -> Unit,
) {
    val d = LocalDesign.current
    val shown = faces.filter { filter == null || it.category == filter }
    val rows = shown.chunked(2)
    val state = rememberLazyListState()
    val focus = remember { FocusRequester() }
    Box(Modifier.fillMaxSize()) {
        LazyColumn(
            state = state,
            modifier = Modifier.fillMaxSize().rotaryScrollable(RotaryScrollableDefaults.behavior(state), focus),
            contentPadding = PaddingValues(top = 40.u, bottom = 150.u),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.u),
        ) {
            item(key = "head") {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    BasicText(stringResource(R.string.all_faces), style = textStyle(30f, 36f, 600), modifier = Modifier.semantics { heading() })
                    CategoryChip(filter, onCategory)
                }
            }
            items(rows.size, key = { rows[it].first().id }) { i ->
                Row(
                    Modifier.graphicsLayer {
                        // Shrink and fade rows away from the middle of the screen, as on the round design.
                        val info = state.layoutInfo.visibleItemsInfo.firstOrNull { it.index == i + 1 }
                        if (info != null) {
                            val cy = (info.offset + info.size / 2f) / d.unitPx
                            val off = max(0f, abs(cy - 240f) - 110f)
                            val sc = max(0.6f, 1f - off / 300f)
                            scaleX = sc
                            scaleY = sc
                            alpha = max(0.35f, sc * 1.4f - 0.4f)
                        }
                    },
                    horizontalArrangement = Arrangement.spacedBy(12.u),
                    verticalAlignment = Alignment.Top,
                ) {
                    rows[i].forEach { face -> Tile(face, lang, face.id == onWatchId, picture(face), pictures) { onPick(face) } }
                    if (rows[i].size == 1) Box(Modifier.width(160.u))
                }
            }
        }
        ScrollBar(state)
    }
    LaunchedEffect(Unit) { focus.requestFocus() }
}

@Composable
private fun CategoryChip(filter: Category?, onClick: () -> Unit) {
    val name = filter?.let { categoryName(it) }
    val label = name?.let { stringResource(R.string.category_chosen, it) } ?: stringResource(R.string.choose_category)
    Box(
        Modifier
            .heightIn(min = 96.u)
            .clip(RoundedCornerShape(48.u))
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label }
            .padding(horizontal = 8.u),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            Modifier
                .height(64.u)
                .clip(RoundedCornerShape(32.u))
                .background(if (name != null) Ink.Text else Ink.Chip)
                .padding(start = if (name != null) 22.u else 30.u, end = 30.u),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.u),
        ) {
            if (filter != null) Icon(categoryIcon(filter), 32f, color = Ink.Chip, mark = Ink.Chip)
            BasicText(name ?: stringResource(R.string.category), style = textStyle(26f, 32f, 600, if (name != null) Ink.Chip else Ink.Text), maxLines = 1)
        }
    }
}

@Composable
private fun Tile(face: Face, lang: String, on: Boolean, file: File, pictures: Int, onClick: () -> Unit) {
    val name = face.name(lang)
    val label = if (on) stringResource(R.string.tile_on, name) else name
    Column(
        Modifier
            .width(160.u)
            .clip(RoundedCornerShape(24.u))
            .clickable(role = Role.Button, onClick = onClick)
            .semantics(mergeDescendants = true) { contentDescription = label },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.u),
    ) {
        Box(
            Modifier
                .border(3.u, if (on) Ink.Text else androidx.compose.ui.graphics.Color.Transparent, CircleShape)
                .padding(8.u),
        ) {
            FacePicture(file, 140f, pictures)
        }
        Row(
            // Inset, so a name as wide as the tile does not run into its rounded corners.
            Modifier.width(160.u).heightIn(min = 32.u).padding(horizontal = 8.u).clearAndSetSemantics { },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.u, Alignment.CenterHorizontally),
        ) {
            if (on) Icon(R.drawable.ic_check, 32f)
            FitText(name, textStyle(26f, 32f, 500), max = 26f, min = 21f, lines = 2, wrapAtMax = true, modifier = Modifier.weight(1f, fill = false))
        }
    }
}

/** The scroll position as a short thumb on the crown side, like the browse screen. */
@Composable
private fun ScrollBar(state: LazyListState) {
    val d = LocalDesign.current
    Canvas(Modifier.fillMaxSize().clearAndSetSemantics { }) {
        val info = state.layoutInfo
        val total = info.totalItemsCount
        if (total == 0) return@Canvas
        val visible = info.visibleItemsInfo
        val avg = visible.sumOf { it.size }.toFloat() / max(1, visible.size)
        val contentH = avg * total
        val viewH = info.viewportEndOffset - info.viewportStartOffset
        if (contentH <= viewH) return@Canvas
        val first = visible.firstOrNull()
        val scrolled = (first?.let { it.index * avg - it.offset } ?: 0f).coerceAtLeast(0f)
        val frac = (scrolled / max(1f, contentH - viewH)).coerceIn(0f, 1f)
        val th = max(8f, 56f * viewH / contentH)
        val track = Rect(Offset(d.px(240f), d.px(240f)), d.px(226f))
        val stroke = Stroke(d.px(7f), cap = StrokeCap.Round)
        drawArc(Ink.Track, 62f - 90f, 56f, false, track.topLeft, track.size, style = stroke)
        drawArc(Ink.Text, 62f + frac * (56f - th) - 90f, th, false, track.topLeft, track.size, style = stroke)
    }
}

/** Category picker (S03c): All faces, then only the categories that have faces. */
@Composable
fun CategoryScreen(categories: List<Category>, current: Category?, onPick: (Category?) -> Unit) {
    TextScreen(top = 48f, bottomRoom = 60f) {
        Heading(stringResource(R.string.category), size = 30f)
        Gap(16f)
        Column(verticalArrangement = Arrangement.spacedBy(12.u)) {
            CategoryRow(stringResource(R.string.all_faces), null, current == null) { onPick(null) }
            categories.forEach { c -> CategoryRow(categoryName(c), c, current == c) { onPick(c) } }
        }
    }
}

@Composable
private fun CategoryRow(name: String, c: Category?, on: Boolean, onClick: () -> Unit) {
    Row(
        Modifier
            .width(320.u)
            .heightIn(min = 96.u)
            .clip(RoundedCornerShape(48.u))
            .background(if (on) Ink.Text else Ink.Chip)
            .clickable(role = Role.Button, onClick = onClick)
            .semantics(mergeDescendants = true) { selected = on; role = Role.Button }
            .padding(horizontal = 24.u),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.u, Alignment.CenterHorizontally),
    ) {
        Icon(categoryIcon(c), 32f, color = if (on) Ink.Chip else Ink.Text)
        BasicText(name, style = textStyle(28f, 34f, 600, if (on) Ink.Chip else Ink.Text), maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
