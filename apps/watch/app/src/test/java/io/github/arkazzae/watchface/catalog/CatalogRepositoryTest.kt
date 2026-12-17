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

    /** Serves the catalog only; pictures fail, which the repository treats as "show less". */
    private inner class Server : Fetcher {
        var online = true
        var gate: CompletableDeferred<Unit>? = null
        var catalogs = 0
        var status: Int? = null
        override fun online() = online
        override suspend fun <T> get(url: String, read: suspend (InputStream) -> T): T {
            if (!url.endsWith("catalog.json")) throw NetError.Status(404)
            catalogs++
            gate?.await()
            if (!online) throw NetError.NoConnection()
            status?.let { throw NetError.Status(it) }
            return read(text.byteInputStream())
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
