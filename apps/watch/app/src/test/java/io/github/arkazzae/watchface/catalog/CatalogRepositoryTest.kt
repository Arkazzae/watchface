package io.github.arkazzae.watchface.catalog

import io.github.arkazzae.watchface.files.FaceFiles
import io.github.arkazzae.watchface.net.Fetcher
import io.github.arkazzae.watchface.net.NetError
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.InputStream

@OptIn(ExperimentalCoroutinesApi::class)
class CatalogRepositoryTest {
    @get:Rule
    val tmp = TemporaryFolder()

    private val text = """{"schema": 1, "faces": [
        {"id": "orbit", "version": 1, "name": {"en": "Orbit"}, "category": "sci-fi", "package": "a.b.orbit",
         "file": "orbit/Orbit-1.apk", "size": 10, "sha256": "${"a".repeat(64)}", "preview": "orbit/Orbit-1.png"}]}"""

    /** Pictures fail unless the test explicitly makes them available. */
    private inner class Server : Fetcher {
        var online = true
        var gate: CompletableDeferred<Unit>? = null
        var catalogs = 0
        var catalog = text
        val available = mutableSetOf<String>()
        val pictures = mutableListOf<String>()
        var status: Int? = null
        override fun online() = online
        override suspend fun <T> get(url: String, read: suspend (InputStream) -> T): T {
            if (!url.endsWith("catalog.json")) {
                val file = url.substringAfterLast('/')
                pictures += file
                if (file !in available) throw NetError.Status(404)
                return read(byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A).inputStream())
            }
            catalogs++
            gate?.await()
            if (!online) throw NetError.NoConnection()
            status?.let { throw NetError.Status(it) }
            return read(catalog.byteInputStream())
        }
    }

    private var now = 1_000L

    private fun repo(server: Server) =
        CatalogRepository(FaceFiles(tmp.root, server, "https://example.test/catalog/"), server) { now }

    @Test
    fun tryAgainShowsLoadingThenTheResult() = runTest {
        val server = Server().apply { online = false }
        val r = repo(server)
        r.refresh()
        assertEquals(CatalogState.Missing(offline = true), r.state.value)

        server.online = true
        server.gate = CompletableDeferred()
        val job = launch { r.retry() }
        runCurrent()
        assertEquals(CatalogState.Loading, r.state.value)
        server.gate?.complete(Unit)
        // Saving the catalog runs on a real thread; wait for the whole retry.
        job.join()
        assertTrue(r.state.value is CatalogState.Ready)
    }

    @Test
    fun tryAgainWithoutConnectionComesBackToNoConnection() = runTest {
        val server = Server().apply { online = false }
        val r = repo(server)
        r.refresh()
        r.retry()
        assertEquals(CatalogState.Missing(offline = true), r.state.value)
    }

    @Test
    fun onResumeRefreshesOnlyAfterAnHour() = runTest {
        val server = Server()
        val r = repo(server)
        r.refreshStale()
        assertEquals(1, server.catalogs)
        val first = r.state.value

        now += 59 * 60 * 1000L
        r.refreshStale()
        assertEquals(1, server.catalogs)

        now += 2 * 60 * 1000L
        r.refreshStale()
        assertEquals(2, server.catalogs)
        // The same catalog again leaves the screen as it is.
        assertSame(first, r.state.value)
    }

    @Test
    fun upgradingSixFacesLoadsElevenDesignsBeforeExtraColorsAndResumesMissingPictures() = runTest {
        val old = listOf("cathode", "orbit", "perimeter", "pulsar", "redline", "shelter")
        val families = listOf(
            listOf("azymut", "azymutblekit", "azymutmalina"),
            listOf("gran", "granlaguna", "granzmierzch"),
            listOf("prad", "pradirys", "pradlimonka"),
        )
        fun catalog(ids: List<String>) = """{"schema":1,"faces":[${ids.joinToString(",") { id ->
            val family = families.find { id in it }
            val extra = if (family == null) "" else
                ""","variant":{"family":"${family.first()}","swatch":"#38DBE0","color":{"en":"Blue"},"order":${family.indexOf(id)}}"""
            """{"id":"$id","package":"a.b.$id","version":1,"file":"$id.apk","size":10,"sha256":"${"a".repeat(64)}",
                "preview":"$id.png","ambient":"$id-dim.png"$extra}"""
        }}]}"""
        tmp.newFile("catalog.json").writeText(catalog(old))
        val server = Server()
        val r = repo(server)
        r.load()
        fun current() = (r.state.value as CatalogState.Ready).catalog
        assertEquals(old, current().visibleFaces(emptyMap(), null).map { it.id })

        val standalone = old + listOf("buddy", "mainspring")
        val pages = (families.map { it.first() } + standalone).sorted()
        val all = (families.flatten() + standalone).sorted()
        server.catalog = catalog(all)
        server.available += pages.map { "$it.png" }
        r.refreshStale()
        assertEquals(17, current().faces.size)
        assertEquals(pages, current().visibleFaces(emptyMap(), null).map { it.id })
        assertEquals(pages.map { "$it.png" }, server.pictures.take(pages.size))
        assertEquals(17, server.pictures.size)
        assertEquals(11, r.pictures.value)

        server.pictures.clear()
        val missing = (all - pages.toSet()).map { "$it.png" }
        server.available += missing
        r.refreshStale()
        r.refreshStale()
        assertEquals(missing, server.pictures)
        assertEquals(17, r.pictures.value)
        assertEquals(1, server.catalogs)
    }

    @Test
    fun aFailedRefreshIsTriedAgainOnTheNextResume() = runTest {
        val server = Server().apply { online = false }
        val r = repo(server)
        r.refreshStale()
        server.online = true
        r.refreshStale()
        assertEquals(2, server.catalogs)
        assertTrue(r.state.value is CatalogState.Ready)
    }

    @Test
    fun anErrorAnswerKeepsTheSavedCatalog() = runTest {
        val server = Server()
        repo(server).refresh()
        for (code in listOf(404, 429, 503)) {
            server.status = code
            // A new process: the saved copy loads, then the refresh fails.
            val r = repo(server)
            r.load()
            r.refresh()
            assertTrue(r.state.value is CatalogState.Ready)
        }
    }

    @Test
    fun anErrorAnswerWithoutASavedCatalogSaysTheFacesDidNotArrive() = runTest {
        val server = Server().apply { status = 404 }
        val r = repo(server)
        r.refresh()
        assertEquals(CatalogState.Missing(offline = false), r.state.value)
        // Nothing tries again by itself until the next resume or Try again.
        assertEquals(1, server.catalogs)
    }

    @Test
    fun twoRefreshesDoNotRunAtOnce() = runTest {
        val server = Server()
        server.gate = CompletableDeferred()
        val r = repo(server)
        val jobs = listOf(launch { r.refresh() }, launch { r.refresh() }, launch { r.refreshStale() })
        runCurrent()
        server.gate?.complete(Unit)
        jobs.forEach { it.join() }
        assertEquals(1, server.catalogs)
    }
}
