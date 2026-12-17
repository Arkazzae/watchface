package io.github.arkazzae.watchface.push

import java.io.File

/** A face this app has put into its slot on the watch. */
data class Installed(val slot: String, val packageName: String, val versionCode: Long)

/** Failures of the Watch Face Push service, sorted by what the app does next. */
sealed class PushError(message: String, cause: Throwable? = null) : Exception(message, cause) {
    /** The app's one slot is taken (code 5). Update the slot instead. */
    class SlotFull(cause: Throwable? = null) : PushError("slot full", cause)

    /** The slot the app asked for is not there any more (update code 5). Add instead. */
    class InvalidSlot(cause: Throwable? = null) : PushError("invalid slot", cause)

    /** The token does not belong to the file (code 6). */
    class BadToken(cause: Throwable? = null) : PushError("wrong token", cause)

    /** The connection to the service was lost, typically after the watch slept. Make a new manager. */
    class LostBinding(cause: Throwable? = null) : PushError("lost binding", cause)

    /** setWatchFaceAsActive works once per install; this was not the first time. */
    class AttemptsUsed(cause: Throwable? = null) : PushError("maximum attempts", cause)

    class MissingPermission(cause: Throwable? = null) : PushError("missing permission", cause)

    class Other(message: String, cause: Throwable? = null) : PushError(message, cause)
}

/** The parts of Watch Face Push the app uses. Behind an interface, so the put-on flow can be tested. */
interface PushService {
    suspend fun installed(): List<Installed>
    suspend fun add(apk: File, token: String): Installed
    suspend fun update(slot: String, apk: File, token: String): Installed
    suspend fun isActive(packageName: String): Boolean
    suspend fun setActive(slot: String)

    /** Drops the current connection; the next call makes a new one. */
    fun reconnect()
}

/** Google's watch face check, run on the watch. It returns the token the push service asks for. */
interface Validator {
    /** The token, or null when the file did not pass. */
    suspend fun token(apk: File): String?
}
