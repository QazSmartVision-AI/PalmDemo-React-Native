package ai.qazsmartvision.qsvpalm

import ai.qazsmartvision.palmsdk.PalmException
import ai.qazsmartvision.palmsdk.PalmTemplate
import ai.qazsmartvision.palmsdk.QsvPalm
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.net.Uri
import android.os.Build
import android.util.Base64
import androidx.exifinterface.media.ExifInterface
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.roundToInt

class QsvpalmModule(private val context: ReactApplicationContext) : NativeQsvpalmSpec(context) {
    private val worker = Executors.newSingleThreadExecutor()

    private fun run(promise: Promise, work: () -> Any?) {
        worker.execute {
            try {
                promise.resolve(work())
            } catch (error: PalmException) {
                promise.reject(codeName(error.code), error.message, error)
            } catch (error: Exception) {
                promise.reject("unknown", error.message ?: error.toString(), error)
            }
        }
    }

    override fun applicationId(promise: Promise) = promise.resolve(context.packageName)

    override fun create(license: String, promise: Promise) = run(promise) {
        if (PalmEngine.sdk == null) PalmEngine.sdk = QsvPalm.create(context.applicationContext, license)
        null
    }

    override fun analyzePhoto(path: String, maxEdge: Double, promise: Promise) = run(promise) {
        val sdk = PalmEngine.require()
        val image = decode(path, maxEdge.toInt())
        try {
            val palm = sdk.detect(image)
            Arguments.createMap().apply {
                putInt("width", image.width)
                putInt("height", image.height)
                val map = PalmEngine.toMap(palm)
                if (map == null) putNull("palm") else putMap("palm", map)
                if (palm != null && palm.isUsable) {
                    putDouble("sharpness", sdk.sharpness(image, palm).toDouble())
                    putString("template", PalmEngine.base64(sdk.extractTemplate(image, palm).toByteArray()))
                    putString("preview", PalmEngine.base64(preview(image)))
                }
            }
        } finally {
            image.recycle()
        }
    }

    override fun extractFrame(wantSharpness: Boolean, minSharpness: Double, promise: Promise) = run(promise) {
        val sdk = PalmEngine.require()
        val frame = PalmEngine.held ?: throw IllegalStateException("No camera frame.")
        Arguments.createMap().apply {
            var sharp = true
            if (wantSharpness) {
                val value = sdk.sharpness(frame.bitmap, frame.palm)
                putDouble("sharpness", value.toDouble())
                sharp = value >= minSharpness
            }
            if (sharp) {
                val start = System.nanoTime()
                val template = sdk.extractTemplate(frame.bitmap, frame.palm)
                putDouble("extractMs", ((System.nanoTime() - start) / 1_000_000).toDouble())
                putString("template", PalmEngine.base64(template.toByteArray()))
            }
        }
    }

    override fun releaseFrame() {
        PalmEngine.release()
    }

    override fun scores(probe: String, templates: ReadableArray, promise: Promise) = run(promise) {
        fun template(text: String) = PalmTemplate.fromByteArray(Base64.decode(text, Base64.NO_WRAP))
        val first = template(probe)
        Arguments.createArray().apply {
            for (i in 0 until templates.size()) {
                pushDouble(PalmTemplate.verify(first, template(templates.getString(i)!!)).toDouble())
            }
        }
    }

    /** Decodes an upright ARGB bitmap no larger than maxEdge on its longest side. */
    private fun decode(path: String, maxEdge: Int): Bitmap {
        val uri = if (path.startsWith("/")) Uri.fromFile(java.io.File(path)) else Uri.parse(path)
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: throw IOException("The image could not be read.")
        val decoded = if (Build.VERSION.SDK_INT >= 28) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(bytes))) { decoder, info, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                val edge = max(info.size.width, info.size.height)
                if (edge > maxEdge) {
                    val scale = maxEdge.toFloat() / edge
                    decoder.setTargetSize(max(1, (info.size.width * scale).roundToInt()),
                        max(1, (info.size.height * scale).roundToInt()))
                }
            }
        } else {
            decodeLegacy(bytes, maxEdge)
        }
        return if (decoded.config == Bitmap.Config.ARGB_8888) decoded
            else decoded.copy(Bitmap.Config.ARGB_8888, false).also { decoded.recycle() }
    }

    /** Android 7 to 8.1: BitmapFactory, then the EXIF orientation and the size limit. */
    private fun decodeLegacy(bytes: ByteArray, maxEdge: Int): Bitmap {
        val image = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            ?: throw IOException("The image could not be decoded.")
        val transform = Matrix()
        when (ExifInterface(bytes.inputStream()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) {
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> transform.setScale(-1f, 1f)
            ExifInterface.ORIENTATION_ROTATE_180 -> transform.setRotate(180f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> transform.setScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> { transform.setRotate(90f); transform.postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_ROTATE_90 -> transform.setRotate(90f)
            ExifInterface.ORIENTATION_TRANSVERSE -> { transform.setRotate(-90f); transform.postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_ROTATE_270 -> transform.setRotate(-90f)
        }
        val edge = max(image.width, image.height)
        if (edge > maxEdge) transform.postScale(maxEdge.toFloat() / edge, maxEdge.toFloat() / edge)
        if (transform.isIdentity) return image
        val result = Bitmap.createBitmap(image, 0, 0, image.width, image.height, transform, true)
        if (result != image) image.recycle()
        return result
    }

    private fun preview(image: Bitmap): ByteArray {
        val scale = minOf(1f, 512f / max(image.width, image.height))
        val small = Bitmap.createScaledBitmap(image, max(1, (image.width * scale).toInt()),
            max(1, (image.height * scale).toInt()), true)
        val out = ByteArrayOutputStream()
        small.compress(Bitmap.CompressFormat.JPEG, 90, out)
        if (small !== image) small.recycle()
        return out.toByteArray()
    }

    private fun codeName(code: PalmException.Code): String {
        val parts = code.name.lowercase().split('_')
        return parts.first() + parts.drop(1).joinToString("") { it.replaceFirstChar(Char::uppercaseChar) }
    }

    companion object {
        const val NAME = NativeQsvpalmSpec.NAME
    }
}
