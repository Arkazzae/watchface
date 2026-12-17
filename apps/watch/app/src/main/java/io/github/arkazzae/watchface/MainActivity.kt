package io.github.arkazzae.watchface

import android.animation.ValueAnimator
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.BasicSwipeToDismissBox
import io.github.arkazzae.watchface.catalog.Catalog
import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.catalog.Category
import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.push.PutOn
import io.github.arkazzae.watchface.ui.BrowseScreen
import io.github.arkazzae.watchface.ui.BrowseStatus
import io.github.arkazzae.watchface.ui.ByHandScreen
import io.github.arkazzae.watchface.ui.CategoryScreen
import io.github.arkazzae.watchface.ui.Design
import io.github.arkazzae.watchface.ui.DoneScreen
import io.github.arkazzae.watchface.ui.ExplainScreen
import io.github.arkazzae.watchface.ui.FaceListScreen
import io.github.arkazzae.watchface.ui.FailedScreen
import io.github.arkazzae.watchface.ui.Haptic
import io.github.arkazzae.watchface.ui.Haptics
import io.github.arkazzae.watchface.ui.Ink
import io.github.arkazzae.watchface.ui.LoadingScreen
import io.github.arkazzae.watchface.ui.LocalDesign
import io.github.arkazzae.watchface.ui.LocalHaptics
import io.github.arkazzae.watchface.ui.LocalReducedMotion
import io.github.arkazzae.watchface.ui.MessageScreen
import io.github.arkazzae.watchface.ui.OfflineScreen
import io.github.arkazzae.watchface.ui.PreviewScreen
import io.github.arkazzae.watchface.ui.Turner
import io.github.arkazzae.watchface.ui.categoryName
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val app get() = application as WatchfaceApp

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycleScope.launch { app.catalog.load() }
        setContent { Root(app, onExit = ::finish, onShowFace = ::showWatchFace) }
    }

    override fun onResume() {
        super.onResume()
        // What is on the watch can change while the app is away (the person picks another face).
        lifecycleScope.launch { app.putOn.refresh() }
        // New faces show up even when the app stays in memory for days. At most once an hour, and the
        // first time right after start; refreshStale() runs after load() since both take the same lock.
        lifecycleScope.launch {
            app.catalog.load()
            app.catalog.refreshStale()
        }
    }

    private fun showWatchFace() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}

private enum class Nav { BROWSE, LIST, CATEGORIES, PREVIEW }

@Composable
private fun Root(app: WatchfaceApp, onExit: () -> Unit, onShowFace: () -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize().background(Ink.Black)) {
        val density = LocalDensity.current
        val side = with(density) { minOf(maxWidth, maxHeight).toPx() }
        val design = remember(side, density.density) { Design(side / 480f, density.density) }
        // "Remove animations" in the system settings sets the animator scale to 0.
        val reduced = !ValueAnimator.areAnimatorsEnabled()
        val view = LocalView.current
        val haptics = remember(view) { Haptics(view) }
        CompositionLocalProvider(LocalDesign provides design, LocalReducedMotion provides reduced, LocalHaptics provides haptics) {
            App(app, onExit, onShowFace)
        }
    }
}

@Composable
private fun App(app: WatchfaceApp, onExit: () -> Unit, onShowFace: () -> Unit) {
    val catalogState by app.catalog.state.collectAsState()
    val needsUpdate by app.catalog.needsUpdate.collectAsState()
    val pictures by app.catalog.pictures.collectAsState()
    val putOn by app.putOn.state.collectAsState()
    val onWatch by app.putOn.onWatch.collectAsState()
    val scope = rememberCoroutineScope()
    val lang = LocalConfiguration.current.locales[0].language
    var updateSeen by rememberSaveable { mutableStateOf(false) }

    val catalog = (catalogState as? CatalogState.Ready)?.catalog
    val haptics = LocalHaptics.current
    fun click() = haptics?.play(Haptic.CLICK)
    LaunchedEffect(catalogState) { app.feedback.catalog(catalogState)?.let { haptics?.play(it) } }
    fun retry() {
        click()
        app.feedback.catalogRetried()
        scope.launch { app.catalog.retry() }
    }

    when {
        needsUpdate && !updateSeen -> {
            MessageScreen(
                stringResource(R.string.update_title),
                stringResource(R.string.update_body),
                if (catalog != null) stringResource(R.string.ok) else null,
                {
                    click()
                    updateSeen = true
                },
            )
            BackHandler { if (catalog != null) updateSeen = true else onExit() }
            return
        }
        catalogState is CatalogState.Loading -> {
            LoadingScreen()
            return
        }
        catalogState is CatalogState.Missing -> {
            val retry: () -> Unit = ::retry
            if ((catalogState as CatalogState.Missing).offline) {
                OfflineScreen(emptyList(), lang, { app.files.previewFile(it) }, pictures, {}, retry)
            } else {
                MessageScreen(stringResource(R.string.catalog_broken_title), stringResource(R.string.catalog_broken_body), stringResource(R.string.try_again), retry, retryIcon = true)
            }
            return
        }
    }
    if (catalog == null) return
    if (catalog.faces.isEmpty()) {
        MessageScreen(stringResource(R.string.catalog_empty_title), stringResource(R.string.catalog_empty_body), stringResource(R.string.try_again), ::retry, retryIcon = true)
        return
    }
    Faces(app, catalog, lang, pictures, putOn, onWatch.installed?.takeIf { onWatch.active }, onExit, onShowFace)
}

@Composable
private fun Faces(
    app: WatchfaceApp,
    catalog: Catalog,
    lang: String,
    pictures: Int,
    putOn: PutOn,
    active: io.github.arkazzae.watchface.push.Installed?,
    onExit: () -> Unit,
    onShowFace: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val reduced = LocalReducedMotion.current
    val faces = catalog.faces
    var nav by rememberSaveable { mutableStateOf(Nav.BROWSE) }
    var filterKey by rememberSaveable { mutableStateOf<String?>(null) }
    val filter = Category.of(filterKey)
    var currentId by rememberSaveable { mutableStateOf<String?>(null) }
    val haptics = LocalHaptics.current
    fun click() = haptics?.play(Haptic.CLICK)
    val turner = remember { Turner { haptics?.play(it) } }
    val open = remember { Animatable(0f) }

    // "On your watch" only for the face in the slot, active, and not older than the catalog's version.
    val onWatchId = active?.let { a -> catalog.byPackage(a.packageName)?.takeIf { a.versionCode >= it.version }?.id }

    // Keep the page and the saved face id in step, across catalog updates and process restarts. A fresh
    // start opens on the face that is on the watch, once the push service has said which one it is.
    LaunchedEffect(faces, onWatchId) {
        turner.count = faces.size
        val target = currentId ?: onWatchId
        val i = faces.indexOfFirst { it.id == target }
        // Only move when the face sits elsewhere in the new list: a jump would cut off a turn in progress.
        if (i >= 0) {
            if (i != turner.idx) turner.jump(i)
        } else if (turner.idx >= faces.size) {
            turner.jump(faces.size - 1)
        }
        if (onWatchId != null && currentId == null) currentId = onWatchId
    }
    LaunchedEffect(turner.idx, turner.inputs, faces) {
        if (turner.inputs > 0 || currentId != null) faces.getOrNull(turner.idx)?.let { currentId = it.id }
    }
    val face = faces.getOrElse(turner.idx) { faces.first() }
    fun faceOf(id: String) = catalog.face(id) ?: face
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        (app.putOn.state.value as? PutOn.NeedPermission)?.let { app.putOn.onPermissionResult(faceOf(it.faceId), granted) }
    }

    // The click is felt the moment the tap is taken; nothing more until the result.
    fun putOn(f: Face) {
        if (app.putOn.start(f)) haptics?.play(Haptic.PUT_ON)
    }
    fun pick(f: Face) {
        currentId = f.id
        turner.jump(faces.indexOf(f))
        nav = Nav.BROWSE
    }
    fun openPreview() {
        nav = Nav.PREVIEW
        scope.launch { open.animateTo(1f, tween(if (reduced) 200 else 420)) }
    }
    fun closePreview() {
        scope.launch {
            open.animateTo(0f, tween(if (reduced) 160 else 300))
            if (nav == Nav.PREVIEW) nav = Nav.BROWSE
        }
    }

    // On a fast watch the whole flow can take under a second. Let the hand finish its sweep before the
    // result shows, so the person sees that something happened.
    // [last] is the last progress shown. While it is set and the flow ended well, the hand is shown
    // completing its turn; the result appears when the effect clears it. Decided in the composition
    // itself, so the result never flashes for a frame before the sweep.
    var last by remember { mutableStateOf<PutOn.Working?>(null) }
    var cancelled by remember { mutableStateOf(false) }
    val ended = last
    val holding = putOn !is PutOn.Working && ended != null && !reduced && !cancelled &&
        putOn !is PutOn.Failed && putOn !is PutOn.Offline
    LaunchedEffect(putOn) {
        if (putOn is PutOn.Working) {
            last = putOn
            cancelled = false
        } else if (last != null) {
            if (holding) delay(900)
            last = null
        }
    }
    val state = if (holding) ended.copy(progress = 1f) else putOn
    // Success, failure and the rest play as their screen appears; a recreated activity stays silent.
    LaunchedEffect(state) { app.feedback.putOn(state)?.let { haptics?.play(it) } }

    // Result screens of the put-on flow come first; Back leaves them.
    when (val s = state) {
        is PutOn.NeedPermission -> {
            val f = faceOf(s.faceId)
            Dismissable(onBack = { app.putOn.dismiss() }, ownBack = true) {
                ExplainScreen(f.name(lang), app.files.previewFile(f), pictures) {
                    click()
                    permission.launch(WatchfaceApp.SET_ACTIVE)
                }
            }
            return
        }
        is PutOn.Done -> {
            val f = faceOf(s.faceId)
            Dismissable(onBack = { app.putOn.dismiss() }, ownBack = true) { DoneScreen(f.name(lang), app.files.previewFile(f), pictures) {
                    click()
                    app.putOn.dismiss()
                }
            }
            return
        }
        is PutOn.ByHand -> {
            val f = faceOf(s.faceId)
            Dismissable(onBack = { app.putOn.dismiss() }, ownBack = true) {
                ByHandScreen(f.name(lang), app.files.previewFile(f), pictures) {
                    click()
                    app.putOn.dismiss()
                    onShowFace()
                }
            }
            return
        }
        is PutOn.Offline -> {
            val saved = faces.filter { app.files.isSaved(it) }
            Dismissable(onBack = { app.putOn.dismiss() }, ownBack = true) {
                OfflineScreen(saved, lang, { app.files.previewFile(it) }, pictures, { f ->
                    click()
                    app.putOn.dismiss()
                    pick(f)
                }, null)
            }
            return
        }
        is PutOn.Failed -> {
            val f = faceOf(s.faceId)
            Dismissable(onBack = { app.putOn.dismiss() }, ownBack = true) {
                FailedScreen(f.name(lang), s.why, s.at, app.files.previewFile(f), pictures) {
                    app.putOn.dismiss()
                    pick(f)
                    putOn(f)
                }
            }
            return
        }
        else -> Unit
    }

    val working = state as? PutOn.Working
    BackHandler {
        when {
            working != null -> if (app.putOn.cancel()) cancelled = true // Ignored once installing began.
            nav == Nav.PREVIEW -> {
                click()
                closePreview()
            }
            nav == Nav.CATEGORIES -> nav = Nav.LIST
            nav == Nav.LIST -> nav = Nav.BROWSE
            else -> onExit()
        }
    }

    val browse = @Composable {
        if (working != null && working.faceId != face.id) catalog.face(working.faceId)?.let { turner.jump(faces.indexOf(it)) }
        Box(Modifier.fillMaxSize().graphicsLayer { alpha = if (nav == Nav.PREVIEW) 1f - open.value else 1f }) {
            val catNames = Category.entries.associateWith { categoryName(it) }
            BrowseScreen(
                faces = faces,
                lang = lang,
                turner = turner,
                picture = { app.files.previewFile(it) },
                pictures = pictures,
                status = BrowseStatus(working?.progress, face.id == onWatchId),
                categoryName = { catNames.getValue(it) },
                onPutOn = ::putOn,
                onOpen = {
                    click()
                    openPreview()
                },
                onList = {
                    click()
                    nav = Nav.LIST
                },
            )
        }
    }
    val list = @Composable {
        FaceListScreen(faces, lang, filter, onWatchId, { app.files.previewFile(it) }, pictures, { f ->
            click()
            pick(f)
        }) {
            click()
            nav = Nav.CATEGORIES
        }
    }

    when (nav) {
        Nav.BROWSE -> Dismissable(onBack = { if (working == null) onExit() }, enabled = working == null) { browse() }
        Nav.PREVIEW -> {
            browse()
            PreviewScreen(face, face.name(lang), open.value, app.files.previewFile(face), { app.catalog.ambient(face) }, pictures)
        }
        Nav.LIST -> Dismissable(onBack = { nav = Nav.BROWSE }, background = browse) { list() }
        Nav.CATEGORIES -> Dismissable(onBack = { nav = Nav.LIST }, background = list) {
            CategoryScreen(catalog.categories, filter) { c ->
                click()
                filterKey = c?.key
                nav = Nav.LIST
            }
        }
    }
}

/**
 * Swipe right to go back, with the screen behind showing through. The window's own swipe-to-dismiss is
 * off (see the theme), because it would close the app while a finger turns the dial.
 */
@Composable
private fun Dismissable(
    onBack: () -> Unit,
    enabled: Boolean = true,
    ownBack: Boolean = false,
    background: (@Composable () -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    if (ownBack) BackHandler(onBack = onBack)
    BasicSwipeToDismissBox(onDismissed = onBack, userSwipeEnabled = enabled) { isBackground ->
        if (isBackground) {
            Box(Modifier.fillMaxSize().background(Ink.Black)) { background?.invoke() }
        } else {
            Box(Modifier.fillMaxSize().background(Ink.Black)) { content() }
        }
    }
}
