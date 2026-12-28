package ai.qazsmartvision.qsvpalm

import ai.qazsmartvision.palmsdk.Palm
import ai.qazsmartvision.palmsdk.QsvPalm
import android.graphics.Bitmap
import android.util.Base64
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

/** The SDK instance and the camera frame that JavaScript is looking at. */
internal object PalmEngine {
    @Volatile var sdk: QsvPalm? = null

    class Held(val bitmap: Bitmap, val palm: Palm)

    /** True from an onFrame event until JavaScript releases it; no frame is analyzed meanwhile. */
    @Volatile var busy = false
    @Volatile var held: Held? = null

    fun require(): QsvPalm = sdk ?: throw IllegalStateException("QsvPalm was not created.")

    fun release() {
        held = null
        busy = false
    }

    fun base64(bytes: ByteArray): String = Base64.encodeToString(bytes, Base64.NO_WRAP)

    fun toMap(palm: Palm?): WritableMap? = palm?.let {
        val box = it.bounds()
        Arguments.createMap().apply {
            putDouble("left", box.left.toDouble())
            putDouble("top", box.top.toDouble())
            putDouble("right", box.right.toDouble())
            putDouble("bottom", box.bottom.toDouble())
            putDouble("confidence", it.confidence.toDouble())
            putBoolean("usable", it.isUsable)
        }
    }
}
