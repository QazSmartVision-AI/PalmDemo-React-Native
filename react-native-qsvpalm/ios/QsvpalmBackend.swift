import Foundation
import ImageIO
import QSVPalm
import UIKit

/// The SDK instance and the camera frame that JavaScript is looking at.
final class PalmEngine {
    static let shared = PalmEngine()

    private let lock = NSLock()
    private var instance: QsvPalm?
    private var busy = false
    private var held: (PalmImage, Palm)?

    var sdk: QsvPalm? {
        get { locked { instance } }
        set { locked { instance = newValue } }
    }
    /// True from an onFrame event until JavaScript releases it.
    var isBusy: Bool { locked { busy } }
    var frame: (PalmImage, Palm)? { locked { held } }

    func hold(_ image: PalmImage, _ palm: Palm?) {
        locked {
            busy = true
            held = palm.map { (image, $0) }
        }
    }

    func release() {
        locked {
            busy = false
            held = nil
        }
    }

    private func locked<T>(_ body: () -> T) -> T {
        lock.lock()
        defer { lock.unlock() }
        return body()
    }

    static func map(_ palm: Palm?) -> Any {
        guard let palm else { return NSNull() }
        return ["left": Double(palm.bounds.minX), "top": Double(palm.bounds.minY),
                "right": Double(palm.bounds.maxX), "bottom": Double(palm.bounds.maxY),
                "confidence": Double(palm.confidence), "usable": palm.isUsable] as [String: Any]
    }
}

/// The module's work, without React Native types.
@objc(QsvpalmBackend)
public final class QsvpalmBackend: NSObject {
    public typealias Resolve = (Any?) -> Void
    public typealias Reject = (String, String) -> Void

    private let queue = DispatchQueue(label: "ai.qazsmartvision.qsvpalm", qos: .userInitiated)

    private struct Failure: LocalizedError {
        let errorDescription: String?
    }

    private func run(_ resolve: @escaping Resolve, _ reject: @escaping Reject, _ work: @escaping () throws -> Any?) {
        queue.async {
            do {
                resolve(try work())
            } catch let error as PalmError {
                reject("\(error.code)", error.message)
            } catch {
                reject("unknown", error.localizedDescription)
            }
        }
    }

    private func sdk() throws -> QsvPalm {
        guard let sdk = PalmEngine.shared.sdk else { throw Failure(errorDescription: "QsvPalm was not created.") }
        return sdk
    }

    @objc public func create(license: String, resolve: @escaping Resolve, reject: @escaping Reject) {
        run(resolve, reject) {
            if PalmEngine.shared.sdk == nil { PalmEngine.shared.sdk = try QsvPalm(license: license) }
            return nil
        }
    }

    @objc public func analyzePhoto(path: String, maxEdge: Int,
                                   resolve: @escaping Resolve, reject: @escaping Reject) {
        run(resolve, reject) {
            let sdk = try self.sdk()
            let url = path.hasPrefix("/") ? URL(fileURLWithPath: path) : URL(string: path)
            guard let url, let source = CGImageSourceCreateWithURL(url as CFURL, nil),
                  let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                    kCGImageSourceCreateThumbnailFromImageAlways: true,
                    kCGImageSourceCreateThumbnailWithTransform: true,  // applies the EXIF orientation
                    kCGImageSourceThumbnailMaxPixelSize: maxEdge,
                    kCGImageSourceShouldCacheImmediately: true,
                  ] as CFDictionary) else {
                throw Failure(errorDescription: "The image could not be read.")
            }
            let image = try PalmImage(cgImage)
            let palm = try sdk.detect(image)
            var result: [String: Any] = ["width": image.width, "height": image.height, "palm": PalmEngine.map(palm)]
            if let palm, palm.isUsable {
                result["sharpness"] = Double(try sdk.sharpness(image, palm: palm))
                result["template"] = try sdk.extractTemplate(image, palm: palm).data.base64EncodedString()
                result["preview"] = Self.preview(cgImage).base64EncodedString()
            }
            return result
        }
    }

    @objc public func extractFrame(wantSharpness: Bool, minSharpness: Double,
                                   resolve: @escaping Resolve, reject: @escaping Reject) {
        run(resolve, reject) {
            let sdk = try self.sdk()
            guard let (image, palm) = PalmEngine.shared.frame else {
                throw Failure(errorDescription: "No camera frame.")
            }
            var result: [String: Any] = [:]
            if wantSharpness {
                let value = Double(try sdk.sharpness(image, palm: palm))
                result["sharpness"] = value
                if value < minSharpness { return result }
            }
            let start = CACurrentMediaTime()
            result["template"] = try sdk.extractTemplate(image, palm: palm).data.base64EncodedString()
            result["extractMs"] = Int((CACurrentMediaTime() - start) * 1000)
            return result
        }
    }

    @objc public func releaseFrame() {
        PalmEngine.shared.release()
    }

    @objc public func scores(probe: String, templates: [String],
                             resolve: @escaping Resolve, reject: @escaping Reject) {
        run(resolve, reject) {
            func template(_ text: String) throws -> PalmTemplate {
                try PalmTemplate(data: Data(base64Encoded: text) ?? Data())
            }
            let first = try template(probe)
            return try templates.map { Double(PalmTemplate.verify(first, try template($0))) }
        }
    }

    private static func preview(_ image: CGImage) -> Data {
        let scale = min(1, 512 / CGFloat(max(image.width, image.height)))
        let size = CGSize(width: CGFloat(image.width) * scale, height: CGFloat(image.height) * scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: size, format: format).jpegData(withCompressionQuality: 0.9) { _ in
            UIImage(cgImage: image).draw(in: CGRect(origin: .zero, size: size))
        }
    }
}
