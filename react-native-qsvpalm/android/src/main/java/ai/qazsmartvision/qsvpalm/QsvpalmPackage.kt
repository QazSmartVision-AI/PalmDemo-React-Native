package ai.qazsmartvision.qsvpalm

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.facebook.react.uimanager.ViewManager

class QsvpalmPackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        if (name == QsvpalmModule.NAME) QsvpalmModule(reactContext) else null

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        listOf(QsvpalmCameraViewManager())

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        mapOf(QsvpalmModule.NAME to ReactModuleInfo(
            QsvpalmModule.NAME, QsvpalmModule.NAME, false, false, false, true))
    }
}
