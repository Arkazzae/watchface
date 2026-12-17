package io.github.arkazzae.watchface.net

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.IOException
import java.io.InputStream
import java.io.InterruptedIOException
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.NoRouteToHostException
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import javax.net.ssl.SSLException

/** Why a transfer failed. Each kind gets its own message, so the person is told what really happened. */
sealed class NetError(message: String, cause: Throwable? = null) : IOException(message, cause) {
    /** Nothing was received: no network, or the server could not be reached. */
    class NoConnection(cause: Throwable? = null) : NetError("no connection", cause)

    /** The transfer started and then stopped. */
    class Dropped(cause: Throwable? = null) : NetError("connection dropped", cause)

    /** The server answered, but not with the file. */
    class Status(val code: Int) : NetError("HTTP $code")
}

/** Network access behind an interface, so the download and catalog logic can be tested without one. */
interface Fetcher {
    /** False when the watch has no network at all. Used to fail fast instead of waiting for a timeout. */
    fun online(): Boolean

    /**
     * Opens [url] and hands the body to [read]. Errors before the body starts are [NetError.NoConnection]
     * or [NetError.Status]; read errors inside [read] become [NetError.Dropped].
     */
    suspend fun <T> get(url: String, read: suspend (InputStream) -> T): T
}

class HttpFetcher(private val isOnline: () -> Boolean, private val userAgent: String) : Fetcher {
    override fun online(): Boolean = isOnline()

    override suspend fun <T> get(url: String, read: suspend (InputStream) -> T): T = withContext(Dispatchers.IO) {
        val conn = URL(url).openConnection() as HttpURLConnection
        // A blocking read does not notice cancellation; closing the connection ends it at once.
        val closer = launch { try { awaitCancellation() } finally { conn.disconnect() } }
        try {
            conn.connectTimeout = 15_000
            conn.readTimeout = 20_000
            conn.instanceFollowRedirects = true
            conn.setRequestProperty("User-Agent", userAgent)
            conn.setRequestProperty("Accept-Encoding", "identity")
            val code = try {
                conn.responseCode
            } catch (e: IOException) {
                throw if (unreachable(e)) NetError.NoConnection(e) else NetError.Dropped(e)
            }
            if (code != HttpURLConnection.HTTP_OK) throw NetError.Status(code)
            val body = try {
                conn.inputStream
            } catch (e: IOException) {
                throw NetError.Dropped(e)
            }
            body.use { read(DroppedOnError(it)) }
        } finally {
            closer.cancel()
            conn.disconnect()
        }
    }

    private fun unreachable(e: IOException) = e is UnknownHostException || e is ConnectException ||
        e is NoRouteToHostException || e is SocketTimeoutException || e is SSLException
}

/** Marks read failures as a dropped connection, so they are told apart from write failures (a full disk). */
private class DroppedOnError(private val inner: InputStream) : InputStream() {
    override fun read(): Int = wrap { inner.read() }
    override fun read(b: ByteArray, off: Int, len: Int): Int = wrap { inner.read(b, off, len) }
    override fun available(): Int = wrap { inner.available() }
    override fun close() = inner.close()

    private inline fun <T> wrap(block: () -> T): T = try {
        block()
    } catch (e: InterruptedIOException) {
        throw NetError.Dropped(e)
    } catch (e: NetError) {
        throw e
    } catch (e: IOException) {
        throw NetError.Dropped(e)
    }
}
