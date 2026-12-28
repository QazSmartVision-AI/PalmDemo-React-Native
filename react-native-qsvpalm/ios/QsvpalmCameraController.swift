import AVFoundation
import Foundation
import QSVPalm
import UIKit

/// The live camera: one portrait frame at a time to the SDK. The frame is held until JavaScript
/// releases it, so that it can ask for the template.
@objc(QsvpalmCameraController)
public final class QsvpalmCameraController: NSObject {
    @objc public var onFrame: ((NSDictionary) -> Void)?
    @objc public var onError: ((NSDictionary) -> Void)?

    private let session = AVCaptureSession()
    private let sink = FrameSink()
    private let sessionQueue = DispatchQueue(label: "qsvpalm.camera.session")
    private let analysisQueue = DispatchQueue(label: "qsvpalm.camera.analysis", qos: .userInitiated)
    private var previewLayer: AVCaptureVideoPreviewLayer?
    private var running = false           // only touched on the main queue
    private var front: Bool?              // only touched on sessionQueue
    private var frontForFrames = false    // only touched on analysisQueue

    @objc(attachToView:) public func attach(to view: UIView) {
        let layer = AVCaptureVideoPreviewLayer(session: session)
        layer.videoGravity = .resizeAspectFill
        view.layer.addSublayer(layer)
        previewLayer = layer
    }

    @objc(layoutWithBounds:) public func layout(bounds: CGRect) {
        previewLayer?.frame = bounds
    }

    @objc public func setRunning(_ running: Bool, front: Bool) {
        self.running = running
        guard running else {
            sessionQueue.async {
                if self.session.isRunning { self.session.stopRunning() }
                PalmEngine.shared.release()
            }
            return
        }
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async {
                guard granted else { return self.fail("Camera permission is needed.") }
                guard self.running else { return }
                self.sessionQueue.async { self.start(front: front) }
            }
        }
    }

    private func start(front: Bool) {
        if self.front != front {
            guard configure(front: front) else { return fail("The camera is not available on this device.") }
            self.front = front
            PalmEngine.shared.release()
        }
        if !session.isRunning { session.startRunning() }
    }

    private func configure(front: Bool) -> Bool {
        guard let device = AVCaptureDevice.default(
                .builtInWideAngleCamera, for: .video, position: front ? .front : .back),
              let input = try? AVCaptureDeviceInput(device: device) else { return false }
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.inputs.forEach { session.removeInput($0) }
        session.outputs.forEach { session.removeOutput($0) }
        session.sessionPreset = .hd1280x720
        guard session.canAddInput(input) else { return false }
        session.addInput(input)
        let output = AVCaptureVideoDataOutput()
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        output.alwaysDiscardsLateVideoFrames = true
        sink.handler = { [weak self] buffer in self?.process(buffer) }
        output.setSampleBufferDelegate(sink, queue: analysisQueue)
        guard session.canAddOutput(output) else { return false }
        session.addOutput(output)
        // Upright, unmirrored frames, as the SDK expects. The preview mirrors the front camera itself.
        if let connection = output.connection(with: .video) {
            connection.videoOrientation = .portrait
            if connection.isVideoMirroringSupported {
                connection.automaticallyAdjustsVideoMirroring = false
                connection.isVideoMirrored = false
            }
        }
        analysisQueue.async { self.frontForFrames = front }
        return true
    }

    /// Runs on analysisQueue.
    private func process(_ sampleBuffer: CMSampleBuffer) {
        guard !PalmEngine.shared.isBusy, let sdk = PalmEngine.shared.sdk,
              let pixels = CMSampleBufferGetImageBuffer(sampleBuffer),
              let cgImage = Self.cgImage(from: pixels) else { return }
        do {
            let image = try PalmImage(cgImage)
            let start = CACurrentMediaTime()
            let palm = try sdk.detect(image)
            let detectMs = Int((CACurrentMediaTime() - start) * 1000)
            PalmEngine.shared.hold(image, palm)
            let payload: NSDictionary = [
                "width": image.width, "height": image.height, "palm": PalmEngine.map(palm),
                "detectMs": detectMs, "mirrored": frontForFrames,
            ]
            DispatchQueue.main.async { self.onFrame?(payload) }
        } catch {
            fail(error.localizedDescription)
        }
    }

    private static func cgImage(from pixels: CVPixelBuffer) -> CGImage? {
        CVPixelBufferLockBaseAddress(pixels, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pixels, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pixels) else { return nil }
        let context = CGContext(
            data: base,
            width: CVPixelBufferGetWidth(pixels),
            height: CVPixelBufferGetHeight(pixels),
            bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(pixels),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.noneSkipFirst.rawValue)
        return context?.makeImage()
    }

    private func fail(_ message: String) {
        DispatchQueue.main.async { self.onError?(["message": message] as NSDictionary) }
    }
}

/// Receives the camera's frames and hands them to the controller.
private final class FrameSink: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    var handler: ((CMSampleBuffer) -> Void)?

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
                       from connection: AVCaptureConnection) {
        handler?(sampleBuffer)
    }
}
