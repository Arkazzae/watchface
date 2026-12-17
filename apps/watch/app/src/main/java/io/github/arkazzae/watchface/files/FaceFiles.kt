package io.github.arkazzae.watchface.files

import io.github.arkazzae.watchface.catalog.Catalog
import io.github.arkazzae.watchface.catalog.Face
import io.github.arkazzae.watchface.net.Fetcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.security.MessageDigest
import kotlin.coroutines.coroutineContext

/** The downloaded file did not match the catalog. It has been deleted. */
class CheckFailed(message: String) : IOException(message)

/** The watch ran out of storage while saving a file. */
class DiskFull(cause: Throwable? = null) : IOException("no space left", cause)

/**
 * Everything the app keeps, under one folder in internal storage (not the cache, which the system may
 * clear, and the app has to work offline):
 *
 *     catalog.json            the last catalog that parsed
 *     previews/<id>-<v>.png   preview, and <id>-<v>-ambient.png for the always-on view
 *     faces/<id>-<v>.apk      faces that passed the size and SHA-256 check
 */
class FaceFiles(root: File, private val fetcher: Fetcher, private val releasesBase: String) {
    val catalogFile = File(root, "catalog.json")
    private val previews = File(root, "previews")
    private val faces = File(root, "faces")

    fun catalogUrl() = releasesBase + "latest/download/catalog.json"

    // Files come from the release named in the catalog, not from "latest", so a release published in
    // the middle of a download cannot mix versions.
    fun fileUrl(catalog: Catalog, name: String) = releasesBase + "download/" + catalog.release + "/" + name

    fun previewFile(face: Face) = File(previews, "${face.key}.png")
    fun ambientFile(face: Face) = File(previews, "${face.key}-ambient.png")
    fun apkFile(face: Face) = File(faces, "${face.key}.apk")
    private fun partFile(face: Face) = File(faces, "${face.key}.part")

    /** A face counts as saved when its file is here. It was checked before it was kept. */
    fun isSaved(face: Face) = apkFile(face).let { it.isFile && it.length() == face.size }

    /** Leftovers of a download that was interrupted, for example by the process being killed. */
    fun dropPartials() {
        faces.listFiles()?.filter { it.name.endsWith(".part") || it.name.endsWith(".tmp") }?.forEach { it.delete() }
        previews.listFiles()?.filter { it.name.endsWith(".tmp") }?.forEach { it.delete() }
    }

    /** Keys of faces a put-on is using right now (downloading, checking or installing), with a count each. */
    private val held = HashMap<String, Int>()

    /**
     * Marks [face] as in use until [release], so [prune] leaves its files alone even when a new
     * catalog no longer lists this version.
     */
    fun hold(face: Face) {
        synchronized(held) { held[face.key] = (held[face.key] ?: 0) + 1 }
    }

    fun release(face: Face) {
        synchronized(held) {
            val n = (held[face.key] ?: return) - 1
            if (n <= 0) held.remove(face.key) else held[face.key] = n
        }
    }

    /**
     * Deletes files of faces and versions that are no longer in [catalog]. Files of a face that is
     * held, and .part and .tmp files (which only exist while something writes them; [dropPartials]
     * clears leftovers at start), are kept.
     */
    fun prune(catalog: Catalog): Unit = synchronized(held) {
        val keep = catalog.faces.flatMap { listOf(previewFile(it), ambientFile(it), apkFile(it)) }.map { it.name }.toMutableSet()
        held.keys.forEach { keep += "$it.apk" }
        listOf(previews, faces).forEach { dir ->
            dir.listFiles()
                ?.filter { it.name !in keep && !it.name.endsWith(".part") && !it.name.endsWith(".tmp") }
                ?.forEach { it.delete() }
        }
    }

    /**
     * Returns the checked file of [face], downloading it if needed. [progress] gets 0..1 from the bytes
     * received against the size in the catalog. A file that fails the size or SHA-256 check is deleted
     * and never returned.
     */
    suspend fun faceApk(catalog: Catalog, face: Face, progress: (Float) -> Unit): File {
        val target = apkFile(face)
        if (target.isFile) {
            // Checked again before every use: a file on disk can be damaged later.
            if (withContext(Dispatchers.IO) { matches(target, face) }) {
                progress(1f)
                return target
            }
            target.delete()
        }
        faces.mkdirs()
        if (faces.usableSpace < face.size + SPARE_BYTES) throw DiskFull()
        val part = partFile(face)
        try {
            fetcher.get(fileUrl(catalog, face.file)) { input ->
                copy(input, part, face.size) { progress(it.toFloat() / face.size) }
            }
            withContext(Dispatchers.IO) {
                if (part.length() != face.size) throw CheckFailed("size ${part.length()}, expected ${face.size}")
                if (sha256(part) != face.sha256) throw CheckFailed("SHA-256 does not match")
                if (!part.renameTo(target)) throw IOException("could not keep the file")
            }
            return target
        } finally {
            part.delete()
        }
    }

    /** Downloads a picture once. Returns null when it cannot be had now; the caller simply shows less. */
    suspend fun picture(catalog: Catalog, name: String, target: File): File? {
        if (target.isFile) return target
        if (!fetcher.online()) return null
        previews.mkdirs()
        val tmp = File(previews, target.name + ".tmp")
        return try {
            fetcher.get(fileUrl(catalog, name)) { input -> copy(input, tmp, MAX_PICTURE_BYTES) {} }
            if (!isPng(tmp) || !tmp.renameTo(target)) null else target
        } catch (e: IOException) {
            null
        } finally {
            tmp.delete()
        }
    }

    private suspend fun copy(input: InputStream, out: File, limit: Long, onBytes: (Long) -> Unit) {
        withContext(Dispatchers.IO) {
            FileOutputStream(out).use { stream ->
                val buf = ByteArray(64 * 1024)
                var total = 0L
                while (true) {
                    coroutineContext.ensureActive()
                    val n = input.read(buf)
                    if (n < 0) break
                    total += n
                    // More bytes than the catalog says means it is not the file we want; stop early.
                    if (total > limit) throw CheckFailed("larger than $limit bytes")
                    try {
                        stream.write(buf, 0, n)
                    } catch (e: IOException) {
                        throw if (noSpace(e, out)) DiskFull(e) else e
                    }
                    onBytes(total)
                }
                try {
                    stream.fd.sync()
                } catch (e: IOException) {
                    throw if (noSpace(e, out)) DiskFull(e) else e
                }
            }
        }
    }

    companion object {
        private const val SPARE_BYTES = 4L * 1024 * 1024
        private const val MAX_PICTURE_BYTES = 4L * 1024 * 1024

        fun matches(file: File, face: Face) = file.length() == face.size && sha256(file) == face.sha256

        fun sha256(file: File): String {
            val md = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    md.update(buf, 0, n)
                }
            }
            return md.digest().joinToString("") { "%02x".format(it) }
        }

        private fun noSpace(e: IOException, file: File) =
            e.message?.contains("ENOSPC") == true || (file.parentFile?.usableSpace ?: 0L) < 256 * 1024

        private fun isPng(file: File): Boolean {
            val sig = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
            if (file.length() < sig.size) return false
            val head = ByteArray(sig.size)
            file.inputStream().use { if (it.read(head) != sig.size) return false }
            return head.contentEquals(sig)
        }
    }
}
