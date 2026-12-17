package io.github.arkazzae.watchface.files

import io.github.arkazzae.watchface.catalog.Catalog
import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.net.Fetcher
import io.github.arkazzae.watchface.net.NetError
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withContext
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.ByteArrayInputStream
import java.io.IOException
import java.io.InputStream
import java.security.MessageDigest
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class FaceFilesTest {
    @get:Rule
    val tmp = TemporaryFolder()

    private val bytes = ByteArray(300_000) { (it * 31).toByte() }
    private val sha = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    private fun face(size: Long = bytes.size.toLong(), hash: String = sha, version: Long = 1) =
        Face("orbit", version, mapOf("en" to "Orbit"), null, "a.b.orbit", "orbit/Orbit-$version.apk", size, hash, "orbit/Orbit-$version.png", null)

    private class FakeFetcher(var body: () -> InputStream) : Fetcher {
        val urls = mutableListOf<String>()
        override fun online() = true
        override suspend fun <T> get(url: String, read: suspend (InputStream) -> T): T {
            urls += url
            return read(body())
        }
    }

    private fun setup(fetcher: Fetcher) = FaceFiles(tmp.root, fetcher, "https://example.test/catalog/")

    @Test
    fun goodFileIsKeptAndComesFromNextToTheCatalog() = runTest {
        val fetcher = FakeFetcher { ByteArrayInputStream(bytes) }
        val files = setup(fetcher)
        val f = face()
        val progress = mutableListOf<Float>()
        val apk = files.faceApk(Catalog(listOf(f)), f) { progress += it }
        assertTrue(apk.isFile)
        assertTrue(files.isSaved(f))
        assertEquals("https://example.test/catalog/orbit/Orbit-1.apk", fetcher.urls.single())
        assertEquals(1f, progress.last())
        // Second time: no download.
        files.faceApk(Catalog(listOf(f)), f) {}
        assertEquals(1, fetcher.urls.size)
    }

    @Test
    fun baseInTheCatalogWins() = runTest {
        val fetcher = FakeFetcher { ByteArrayInputStream(bytes) }
        val files = setup(fetcher)
        val f = face()
        assertEquals("https://example.test/catalog/catalog.json", files.catalogUrl())
        files.faceApk(Catalog(listOf(f), base = "https://cdn.example.test/faces/"), f) {}
        assertEquals("https://cdn.example.test/faces/orbit/Orbit-1.apk", fetcher.urls.single())
    }

    @Test
    fun wrongHashIsDeletedAndReported() = runTest {
        val files = setup(FakeFetcher { ByteArrayInputStream(bytes) })
        val f = face(hash = "0".repeat(64))
        try {
            files.faceApk(Catalog(listOf(f)), f) {}
            fail()
        } catch (e: CheckFailed) {
        }
        assertFalse(files.isSaved(f))
        assertEquals(0, tmp.root.walk().count { it.isFile })
    }

    @Test
    fun wrongSizeIsDeleted() = runTest {
        val short = setup(FakeFetcher { ByteArrayInputStream(bytes.copyOf(1000)) })
        val f = face()
        try {
            short.faceApk(Catalog(listOf(f)), f) {}
            fail()
        } catch (e: CheckFailed) {
        }
        val long = setup(FakeFetcher { ByteArrayInputStream(bytes + bytes) })
        try {
            long.faceApk(Catalog(listOf(f)), f) {}
            fail()
        } catch (e: CheckFailed) {
        }
        assertEquals(0, tmp.root.walk().count { it.isFile })
    }

    @Test
    fun droppedConnectionLeavesNothingBehind() = runTest {
        val files = setup(FakeFetcher {
            object : InputStream() {
                var n = 0
                override fun read(): Int = if (n++ < 1000) 1 else throw NetError.Dropped(IOException("reset"))
            }
        })
        val f = face()
        try {
            files.faceApk(Catalog(listOf(f)), f) {}
            fail()
        } catch (e: NetError.Dropped) {
        }
        assertEquals(0, tmp.root.walk().count { it.isFile })
    }

    @Test
    fun damagedSavedFileIsFetchedAgain() = runTest {
        val fetcher = FakeFetcher { ByteArrayInputStream(bytes) }
        val files = setup(fetcher)
        val f = face()
        files.faceApk(Catalog(listOf(f)), f) {}
        files.apkFile(f).writeBytes(bytes.copyOf().also { it[5] = 9 })
        files.faceApk(Catalog(listOf(f)), f) {}
        assertEquals(2, fetcher.urls.size)
        assertTrue(FaceFiles.matches(files.apkFile(f), f))
    }

    @Test
    fun pruneDropsOldVersions() = runTest {
        val files = setup(FakeFetcher { ByteArrayInputStream(bytes) })
        val v1 = face()
        files.faceApk(Catalog(listOf(v1)), v1) {}
        val v2 = face(version = 2)
        files.prune(Catalog(listOf(v2)))
        assertFalse(files.apkFile(v1).exists())
    }

    /** Gives the first [head] bytes, then waits for [go] before the rest, like a slow server. */
    private class Paused(private val data: ByteArray, private val head: Int) : InputStream() {
        val reached = CountDownLatch(1)
        val go = CountDownLatch(1)
        private var pos = 0
        override fun read(): Int = throw UnsupportedOperationException()
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (pos >= data.size) return -1
            if (pos >= head) {
                reached.countDown()
                go.await(10, TimeUnit.SECONDS)
            }
            val n = minOf(len, (if (pos < head) head else data.size) - pos)
            System.arraycopy(data, pos, b, off, n)
            pos += n
            return n
        }
    }

    @Test
    fun pruneDuringADownloadLeavesItAlone() = runTest {
        val stream = Paused(bytes, 100_000)
        val files = setup(FakeFetcher { stream })
        val v1 = face()
        files.hold(v1)
        val download = async(Dispatchers.IO) { files.faceApk(Catalog(listOf(v1)), v1) {} }
        withContext(Dispatchers.IO) { stream.reached.await(10, TimeUnit.SECONDS) }
        // A new catalog arrives in the middle: this version is gone from it.
        files.prune(Catalog(listOf(face(version = 2))))
        stream.go.countDown()
        val apk = download.await()
        assertTrue(FaceFiles.matches(apk, v1))
        // Still there while it is being checked and installed.
        files.prune(Catalog(listOf(face(version = 2))))
        assertTrue(apk.isFile)
        files.release(v1)
        files.prune(Catalog(listOf(face(version = 2))))
        assertFalse(apk.exists())
    }

    @Test
    fun pruneKeepsFilesBeingWritten() = runTest {
        val files = setup(FakeFetcher { ByteArrayInputStream(bytes) })
        val previews = tmp.newFolder("previews")
        val faces = tmp.newFolder("faces")
        val picture = java.io.File(previews, "orbit-1.png.tmp").apply { writeText("x") }
        val part = java.io.File(faces, "orbit-1.part").apply { writeText("x") }
        files.prune(Catalog(emptyList()))
        assertTrue(picture.isFile)
        assertTrue(part.isFile)
        // At start nothing writes yet, so leftovers go.
        files.dropPartials()
        assertFalse(picture.exists())
        assertFalse(part.exists())
    }
}
