package ai.qazsmartvision.qsvpalm

import ai.qazsmartvision.palmsdk.YuvFrame
import android.os.SystemClock
import android.util.Size
import android.view.View
import android.view.View.MeasureSpec
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.WritableMap
import com.facebook.react.common.MapBuilder
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * The live camera. It analyzes one YUV frame at a time and sends what it found to JavaScript as
 * onFrame; the next frame waits until JavaScript releases this one (PalmEngine.busy).
 */
class QsvpalmCameraView(reactCtx: ThemedReactContext) : FrameLayout(reactCtx), LifecycleEventListener {
    private val themed = reactCtx

    // TextureView, not the default SurfaceView: a SurfaceView inside React Native's view tree draws behind it (black).
    private val previewView = PreviewView(reactCtx).apply {
        scaleType = PreviewView.ScaleType.FILL_CENTER
        implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    }
    private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private var provider: ProcessCameraProvider? = null
    private var front = false
    private var active = false
    private var boundFront: Boolean? = null

    // React Native only lays out the shadow tree, so the PreviewView stays 0x0 and CameraX never gets a surface.
    // Measure and lay it out whenever a layout is requested.
    private val measureAndLayout = Runnable {
        previewView.measure(
            MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
        )
        previewView.layout(0, 0, width, height)
    }

    init {
        addView(previewView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        themed.addLifecycleEventListener(this)
        // PreviewView makes a new TextureView when the camera reopens; it needs laying out too.
        previewView.setOnHierarchyChangeListener(object : OnHierarchyChangeListener {
            override fun onChildViewAdded(parent: View?, child: View?) {
                post(measureAndLayout)
            }

            override fun onChildViewRemoved(parent: View?, child: View?) {}
        })
    }

    // A frame sent as the app was leaving may never be released by JavaScript; no other would follow it.
    override fun onHostResume() = PalmEngine.release()

    override fun onHostPause() {}

    override fun onHostDestroy() {}

    override fun requestLayout() {
        super.requestLayout()
        post(measureAndLayout)
    }

    fun setFacing(value: String?) {
        front = value == "front"
    }

    fun setActive(value: Boolean) {
        active = value
    }

    /** Called after each prop update. */
    fun update() {
        post(measureAndLayout)
        if (!active) {
            stop()
            return
        }
        if (boundFront == front) return
        boundFront = front
        PalmEngine.release()
        ProcessCameraProvider.getInstance(context).addListener({
            provider = ProcessCameraProvider.getInstance(context).get()
            bind()
        }, ContextCompat.getMainExecutor(context))
    }

    private fun bind() {
        val cameraProvider = provider ?: return
        if (boundFront == null) return
        cameraProvider.unbindAll()
        // Preview and analysis share 16:9 so that boxes line up with the preview.
        @Suppress("DEPRECATION")
        val preview = Preview.Builder().setTargetResolution(Size(720, 1280)).build()
            .also { it.setSurfaceProvider(previewView.surfaceProvider) }
        @Suppress("DEPRECATION")
        val analysis = ImageAnalysis.Builder()
            .setTargetResolution(Size(720, 1280))
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
            .build()
        analysis.setAnalyzer(analysisExecutor) { frame -> analyze(frame) }
        try {
            val selector = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
            // The activity's lifecycle: the camera closes in the background and reopens on return.
            val activity = themed.currentActivity as LifecycleOwner
            cameraProvider.bindToLifecycle(activity, selector, preview, analysis)
        } catch (error: Exception) {
            dispatch("onError", message("The camera is not available."))
        }
    }

    private fun stop() {
        if (boundFront == null) return
        boundFront = null
        provider?.unbindAll()
        PalmEngine.release()
    }

    private fun analyze(frame: ImageProxy) {
        frame.use {
            if (PalmEngine.busy) return
            val sdk = PalmEngine.sdk ?: return
            try {
                val bitmap = it.toYuvFrame().toBitmap(it.imageInfo.rotationDegrees)
                val start = SystemClock.elapsedRealtime()
                val palm = sdk.detect(bitmap)
                val detectMs = SystemClock.elapsedRealtime() - start
                PalmEngine.busy = true
                PalmEngine.held = palm?.let { found -> PalmEngine.Held(bitmap, found) }
                dispatch("onFrame", Arguments.createMap().apply {
                    putInt("width", bitmap.width)
                    putInt("height", bitmap.height)
                    val map = PalmEngine.toMap(palm)
                    if (map == null) putNull("palm") else putMap("palm", map)
                    putInt("detectMs", detectMs.toInt())
                    putBoolean("mirrored", front)
                })
            } catch (e: Exception) {
                dispatch("onError", message(e.message ?: e.toString()))
            }
        }
    }

    private fun message(text: String) = Arguments.createMap().apply { putString("message", text) }

    private fun dispatch(name: String, payload: WritableMap) {
        val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(themed, id)
        if (dispatcher == null) {
            PalmEngine.release()
            return
        }
        dispatcher.dispatchEvent(OnCameraEvent(UIManagerHelper.getSurfaceId(this), id, name, payload))
    }

    /** Stops the camera and the analyser. Called when React Native drops the view. */
    fun release() {
        themed.removeLifecycleEventListener(this)
        stop()
        analysisExecutor.shutdown()
    }
}

/** The Y, U and V planes of a CameraX frame, with their strides, as the SDK reads them. */
internal fun ImageProxy.toYuvFrame(): YuvFrame {
    fun bytes(plane: ImageProxy.PlaneProxy): ByteArray {
        val buffer = plane.buffer
        buffer.rewind()
        return ByteArray(buffer.remaining()).also { buffer.get(it) }
    }
    val y = planes[0]
    val u = planes[1]
    val v = planes[2]
    return YuvFrame(
        width = width,
        height = height,
        y = bytes(y), yRowStride = y.rowStride,
        u = bytes(u), uRowStride = u.rowStride, uPixelStride = u.pixelStride,
        v = bytes(v), vRowStride = v.rowStride, vPixelStride = v.pixelStride,
    )
}

/** The "onResult" and "onError" events, dispatched through the New Architecture EventDispatcher. */
private class OnCameraEvent(surfaceId: Int, viewId: Int, private val name: String, private val payload: WritableMap) :
    Event<OnCameraEvent>(surfaceId, viewId) {
    override fun getEventName() = name
    override fun getEventData(): WritableMap = payload
}

class QsvpalmCameraViewManager : SimpleViewManager<QsvpalmCameraView>() {

    override fun getName() = "QsvpalmCameraView"

    override fun createViewInstance(context: ThemedReactContext) = QsvpalmCameraView(context)

    override fun onAfterUpdateTransaction(view: QsvpalmCameraView) {
        super.onAfterUpdateTransaction(view)
        view.update()
    }

    override fun onDropViewInstance(view: QsvpalmCameraView) {
        view.release()
        super.onDropViewInstance(view)
    }

    @ReactProp(name = "facing")
    fun setFacing(view: QsvpalmCameraView, value: String?) = view.setFacing(value)

    @ReactProp(name = "active", defaultBoolean = false)
    fun setActive(view: QsvpalmCameraView, value: Boolean) = view.setActive(value)

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> = MapBuilder.of(
        "onFrame", MapBuilder.of("registrationName", "onFrame"),
        "onError", MapBuilder.of("registrationName", "onError"),
    )
}
