package io.github.arkazzae.watchface.push

import android.content.Context
import android.os.ParcelFileDescriptor
import android.util.Log
import io.github.arkazzae.watchface.BuildConfig
import androidx.wear.watchfacepush.WatchFacePushManager
import androidx.wear.watchfacepush.WatchFacePushManager.AddWatchFaceException
import androidx.wear.watchfacepush.WatchFacePushManager.IsWatchFaceActiveException
import androidx.wear.watchfacepush.WatchFacePushManager.ListWatchFacesException
import androidx.wear.watchfacepush.WatchFacePushManager.SetWatchFaceAsActiveException
import androidx.wear.watchfacepush.WatchFacePushManager.UpdateWatchFaceException
import androidx.wear.watchfacepush.WatchFacePushManager.WatchFaceDetails
import androidx.wear.watchfacepush.WatchFacePushManagerFactory
import com.google.android.wearable.watchface.validator.client.DwfValidatorFactory
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

class WatchFacePush(private val context: Context) : PushService {
    @Volatile
    private var manager: WatchFacePushManager? = null

    private fun mgr(): WatchFacePushManager =
        manager ?: WatchFacePushManagerFactory.createWatchFacePushManager(context).also { manager = it }

    override fun reconnect() {
        manager = null
    }

    override suspend fun installed(): List<Installed> = call {
        val r = mgr().listWatchFaces()
        if (BuildConfig.DEBUG) Log.d(TAG, "slots left ${r.remainingSlotCount}, installed ${r.installedWatchFaceDetails.map { it.toInstalled() }}")
        r.installedWatchFaceDetails.map { it.toInstalled() }
    }

    override suspend fun add(apk: File, token: String): Installed = call {
        ParcelFileDescriptor.open(apk, ParcelFileDescriptor.MODE_READ_ONLY).use { mgr().addWatchFace(it, token).toInstalled() }
    }

    override suspend fun update(slot: String, apk: File, token: String): Installed = call {
        ParcelFileDescriptor.open(apk, ParcelFileDescriptor.MODE_READ_ONLY).use { mgr().updateWatchFace(slot, it, token).toInstalled() }
    }

    override suspend fun isActive(packageName: String): Boolean = call { mgr().isWatchFaceActive(packageName) }

    override suspend fun setActive(slot: String) = call { mgr().setWatchFaceAsActive(slot) }

    private fun WatchFaceDetails.toInstalled() = Installed(slotId, packageName, versionCode)

    private suspend fun <T> call(block: suspend () -> T): T = try {
        block()
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        if (BuildConfig.DEBUG) Log.d(TAG, "push call failed", e)
        throw map(e)
    }

    private fun map(e: Exception): Exception = when (e) {
        is AddWatchFaceException -> when (e.errorCode) {
            AddWatchFaceException.ERROR_SLOT_LIMIT_REACHED -> PushError.SlotFull(e)
            AddWatchFaceException.ERROR_INVALID_VALIDATION_TOKEN -> PushError.BadToken(e)
            AddWatchFaceException.ERROR_UNKNOWN -> PushError.LostBinding(e)
            else -> PushError.Other("add failed, code ${e.errorCode}", e)
        }
        is UpdateWatchFaceException -> when (e.errorCode) {
            UpdateWatchFaceException.ERROR_INVALID_SLOT_ID -> PushError.InvalidSlot(e)
            UpdateWatchFaceException.ERROR_INVALID_VALIDATION_TOKEN -> PushError.BadToken(e)
            UpdateWatchFaceException.ERROR_UNKNOWN -> PushError.LostBinding(e)
            else -> PushError.Other("update failed, code ${e.errorCode}", e)
        }
        is SetWatchFaceAsActiveException -> when (e.errorCode) {
            SetWatchFaceAsActiveException.ERROR_MAXIMUM_ATTEMPTS_REACHED -> PushError.AttemptsUsed(e)
            SetWatchFaceAsActiveException.ERROR_MISSING_PERMISSION -> PushError.MissingPermission(e)
            SetWatchFaceAsActiveException.ERROR_UNKNOWN -> PushError.LostBinding(e)
            else -> PushError.Other("set active failed, code ${e.errorCode}", e)
        }
        is ListWatchFacesException -> PushError.LostBinding(e)
        is IsWatchFaceActiveException ->
            if (e.errorCode == IsWatchFaceActiveException.ERROR_UNKNOWN) PushError.LostBinding(e) else PushError.Other("is active failed", e)
        is SecurityException -> PushError.Other("not allowed", e)
        // "Binding to the watch face receiver was unsuccessful" and similar: the service went away.
        is RuntimeException -> PushError.LostBinding(e)
        else -> PushError.Other(e.toString(), e)
    }

    private companion object {
        const val TAG = "watchface"
    }
}

/** Runs Google's validator on the watch. The token is made for this app's package. */
class WatchFaceValidator(private val appPackage: String) : Validator {
    override suspend fun token(apk: File): String? = withContext(Dispatchers.Default) {
        val result = DwfValidatorFactory.create().validate(apk, appPackage)
        if (result.failures().isEmpty()) result.validationToken() else null
    }
}
