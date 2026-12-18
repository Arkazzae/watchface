package io.github.arkazzae.watchface

import android.animation.ValueAnimator
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.BasicSwipeToDismissBox
import androidx.wear.compose.foundation.pager.PagerState
import io.github.arkazzae.watchface.catalog.Catalog
import io.github.arkazzae.watchface.catalog.CatalogState
import io.github.arkazzae.watchface.catalog.Category
import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.push.PutOn
import io.github.arkazzae.watchface.ui.BrowseScreen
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
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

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

private enum class Nav { BROWSE, LIST, CATEGORIES }

@Composable
private fun Root(app: WatchfaceApp, onExit: () -> Unit, onShowFace: () -> Unit) {
    // The window already supplies the black background, including behind a dismissal.
    BoxWithConstraints(Modifier.fillMaxSize()) {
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

    val latest = (catalogState as? CatalogState.Ready)?.catalog
    val pending = app.putOn.requestedFace?.takeUnless { putOn is PutOn.Idle }
    val catalog = remember(latest, pending) {
        // A refresh may remove a color while the system is asking to activate it.
        if (latest == null || pending == null || latest.face(pending.id) == pending) latest
        else latest.copy(faces = latest.faces.filterNot { it.id == pending.id } + pending)
    }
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
    var nav by rememberSaveable { mutableStateOf(Nav.BROWSE) }
    var filterKey by rememberSaveable { mutableStateOf<String?>(null) }
    val filter = Category.of(filterKey)
    var currentPage by rememberSaveable { mutableStateOf<String?>(null) }
    val haptics = LocalHaptics.current
    fun click() = haptics?.play(Haptic.CLICK)

    // "On your watch" only for the face in the slot, active, and not older than the catalog's version.
    val onWatchId = active?.let { a -> catalog.byPackage(a.packageName)?.takeIf { a.versionCode >= it.version }?.id }
    val onWatchPage = onWatchId?.let { catalog.face(it)?.pageKey }
    LaunchedEffect(onWatchPage) {
        if (currentPage == null) currentPage = onWatchPage
    }

    // Keep explicit color picks across swipes, grid visits and process restarts. A tap during
    // the initial read takes precedence over the earlier preference.
    val preferences = remember { app.getSharedPreferences("face_colors", Context.MODE_PRIVATE) }
    var colors by remember { mutableStateOf(emptyMap<String, String?>()) }
    LaunchedEffect(preferences) {
        val saved = withContext(Dispatchers.IO) { preferences.all.mapValues { it.value as? String } }
        colors = saved + colors
    }
    fun chooseColor(f: Face) {
        if (f.variant == null || colors[f.pageKey] == f.id) return
        colors = colors + (f.pageKey to f.id)
        preferences.edit().putString(f.pageKey, f.id).apply()
    }

    // A color change keeps the pager in place. A refreshed catalog may insert or remove pages.
    val working = putOn as? PutOn.Working
    val faces = remember(catalog, colors, onWatchId, working?.faceId) {
        catalog.visibleFaces(colors, onWatchId, working?.faceId)
    }
    val target = working?.let { catalog.face(it.faceId)?.pageKey } ?: currentPage ?: onWatchPage
    val start = faces.indexOfFirst { it.pageKey == target }.coerceAtLeast(0)
    // A pick from the grid should be visible in the very first frame back on the pager.
    val pager = remember(catalog, nav) { PagerState(start, 0f) { catalog.pages.size } }
    val listState = key(filter) { rememberLazyListState() }
    fun faceOf(id: String) = requireNotNull(catalog.face(id))
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        (app.putOn.state.value as? PutOn.NeedPermission)?.let { app.putOn.onPermissionResult(faceOf(it.faceId), granted) }
    }

    // The click is felt the moment the tap is taken; nothing more until the result.
    fun putOn(f: Face) {
        if (app.putOn.start(f)) haptics?.play(Haptic.PUT_ON)
    }
    fun pick(f: Face) {
        chooseColor(f)
        currentPage = f.pageKey
        nav = Nav.BROWSE
    }

    // Success, failure and the rest play as their screen appears; a recreated activity stays silent.
    LaunchedEffect(putOn) { app.feedback.putOn(putOn)?.let { haptics?.play(it) } }

    // Result screens of the put-on flow come first; Back leaves them.
    when (val s = putOn) {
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
            val saved = remember(catalog, colors, onWatchId) {
                catalog.visibleFaces(colors, onWatchId, available = app.files::isSaved)
            }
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

    BackHandler {
        when {
            working != null -> app.putOn.cancel() // Ignored once installation has begun.
            nav == Nav.CATEGORIES -> nav = Nav.LIST
            nav == Nav.LIST -> nav = Nav.BROWSE
            else -> onExit()
        }
    }

    val browse = @Composable {
        BrowseScreen(
            faces = faces,
            variants = catalog.pages,
            lang = lang,
            pager = pager,
            selected = start,
            onSelect = { currentPage = it.pageKey },
            onColor = {
                chooseColor(it)
                currentPage = it.pageKey
                haptics?.play(Haptic.PAGE)
            },
            picture = { app.files.previewFile(it) },
            ambient = { app.catalog.ambient(it) },
            pictures = pictures,
            putting = working?.progress,
            onWatchId = onWatchId,
            active = nav == Nav.BROWSE,
            onPutOn = ::putOn,
            onList = {
                click()
                nav = Nav.LIST
            },
        )
    }
    val list = @Composable {
        FaceListScreen(faces, lang, filter, listState, onWatchId, { app.files.previewFile(it) }, pictures, { f ->
            click()
            pick(f)
        }) {
            click()
            nav = Nav.CATEGORIES
        }
    }

    when (nav) {
        Nav.BROWSE -> Dismissable(
            onBack = { if (working == null) onExit() },
            enabled = working == null && pager.settledPage == 0,
        ) { browse() }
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
 * off (see the theme) so the Wear pager can reserve the first page’s left edge for Back.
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
