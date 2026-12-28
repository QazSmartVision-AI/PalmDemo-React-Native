<div align="center">

<img src="https://github.com/user-attachments/assets/68c41b0f-2298-420b-b847-31165faaa502" alt="QazSmartVision.AI" width="480">

# Palm SDK — React Native samples

**Palm detection and palm recognition for React Native, on Android and iOS.**<br>
Everything runs on the device, with no network connection.

![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B-3DDC84?logo=android&logoColor=white)
![iOS 16+](https://img.shields.io/badge/iOS-16%2B-000000?logo=apple&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)
![On-device](https://img.shields.io/badge/runs-100%25%20on--device-success)

[Screenshots and video](#sample-app-screenshots-and-video) · [Sample app](#sample-app) · [React Native package](#react-native-package) · [Requirements](#requirements) · [Build and run](#build-and-run) · [Licenses](#licenses)

</div>

## Sample app screenshots and video

<p align="center">
  <a href="https://pub-61ba5c5d7d794c4bbe52260a9e3aec89.r2.dev/palm-sdk/phone-demo.mp4"><img src="https://github.com/user-attachments/assets/fe3457bd-76e6-4989-a06f-10ed3e4cf421" width="280" alt="Palm Demo enrolling a palm and identifying it with the live camera"></a><br>
  <em>Recorded on an iPhone with the iOS sample app. <a href="https://pub-61ba5c5d7d794c4bbe52260a9e3aec89.r2.dev/palm-sdk/phone-demo.mp4">Watch the full video</a>.</em>
</p>

<p align="center">
  <a href="https://github.com/user-attachments/assets/79f4c765-9e09-49e2-beef-a8818319edcb"><img src="https://github.com/user-attachments/assets/79f4c765-9e09-49e2-beef-a8818319edcb" width="24%" alt="Palm Demo home screen with enroll, identify, enrolled palms and Quickstart options"></a>
  <a href="https://github.com/user-attachments/assets/74a17a93-7dfc-4c7c-bde0-12e4554f7174"><img src="https://github.com/user-attachments/assets/74a17a93-7dfc-4c7c-bde0-12e4554f7174" width="24%" alt="Enrolling a palm from the live camera, with the palm outlined in the frame"></a>
  <a href="https://github.com/user-attachments/assets/37bf2b6a-9cd1-47a5-9a75-0536285664dc"><img src="https://github.com/user-attachments/assets/37bf2b6a-9cd1-47a5-9a75-0536285664dc" width="24%" alt="Live camera identifying an enrolled palm with a match score of 0.86"></a>
  <a href="https://github.com/user-attachments/assets/7c96e9cc-be2a-4f9b-b5bc-7a8fc932465b"><img src="https://github.com/user-attachments/assets/7c96e9cc-be2a-4f9b-b5bc-7a8fc932465b" width="24%" alt="Photo identified as an enrolled person with a match score of 0.92"></a><br>
  <em>Home, live enrollment, live identification, and identification from a photo.</em>
</p>

## Sample app

This repository contains the Palm SDK as a React Native package (`react-native-qsvpalm`, which wraps the Android AAR and the iOS XCFramework) and one sample app, **Palm Demo** (`palm_demo`). Enroll palms from the photo library or the live camera, then identify them from a photo or the live camera.

```text
PalmDemo-React-Native/
├── react-native-qsvpalm/   Palm SDK package: TypeScript API, Android and iOS modules
└── palm_demo/              Palm Demo app (uses react-native-qsvpalm)
```

- **Enroll:** from a photo or the live camera. The app asks for the whole palm in the center of the frame and rejects cut-off or blurred scans.
- **Identify:** from a photo or the live camera. **Stop on match** (the default) stops as soon as an enrolled person is recognized. **Real-time** keeps identifying.
- **Enrolled palms:** browse or delete them.
- **Quickstart:** the steps to add the package and get a first result.

## React Native package

`react-native-qsvpalm` is the same Palm SDK as the native Android and iOS libraries, packaged for React Native. It uses the same models, the same license and the same templates. Only the calls are different: TypeScript instead of Kotlin or Swift. For the SDK itself, see the [SDK README](https://github.com/QazSmartVision-AI/PalmSDK-Android-iOS#readme).

### Add the package

Copy `react-native-qsvpalm/` into your app's folder (Metro does not see packages outside it) and, from your app's folder, install it:

```sh
npm install ./react-native-qsvpalm
```

Then rebuild the app. The Android library and the iOS framework are included in the package. On iOS, install the pods (`cd ios && pod install`).

### Platform setup

- **Android:** minimum SDK 24 (Android 7.0). Tell the build not to strip the SDK's native library, in `android/app/build.gradle`:

  ```groovy
  android {
      packaging { jniLibs { keepDebugSymbols += '**/libqsvpalm.so' } }
  }
  ```

  For the live camera, the package declares the camera permission; your app asks the user for it at run time (`Palm.requestCameraPermission()`).
- **iOS:** minimum deployment target 16.0 (`platform :ios, '16.0'` in `ios/Podfile`). Add the usage descriptions to `Info.plist`, for the live camera and for picking photos:

  ```xml
  <key>NSCameraUsageDescription</key>
  <string>The camera reads palms in live view.</string>
  <key>NSPhotoLibraryUsageDescription</key>
  <string>Pick palm photos to enroll or identify.</string>
  ```

### Use it

Create the SDK once. Creating it checks the license and loads the models.

```ts
import * as Palm from 'react-native-qsvpalm';

await Palm.create(license);                           // rejects with an error code

const photo = await Palm.analyzePhoto(uri);
if (photo.palm?.usable) {
  const template = photo.template!;                   // 512 bytes, base64
  const score = await Palm.verify(template, enrolledTemplate);
  const samePalm = score > 0.71;
}
```

To compare one template with many, use `Palm.scores(template, enrolledTemplates)`.

### Live camera

`Palm.PalmCamera` shows the camera on Android and iOS and reports one frame at a time through `onFrame`. Call `Palm.extractFrame()` for that frame's template, then `Palm.releaseFrame()` for the next one:

```tsx
<Palm.PalmCamera
  style={{ flex: 1 }}
  facing="back"
  active
  onFrame={async ({ nativeEvent: frame }) => {
    if (frame.palm?.usable) {
      const { template } = await Palm.extractFrame();
      // compare the template
    }
    Palm.releaseFrame();
  }}
  onError={({ nativeEvent }) => console.warn(nativeEvent.message)}
/>
```

The sample app's [camera screen](palm_demo/src/CameraScreen.tsx) does this.

### Errors

If the license check fails, `Palm.create` rejects, and its `code` tells you why:

| `error.code` | Cause |
| --- | --- |
| `licenseInvalid` | The license is missing or malformed, is for another platform, or doesn't include Palm. |
| `licenseAppMismatch` | The license doesn't cover this app's application ID or bundle identifier. |
| `licenseExpired` | The license has expired. |

## Requirements

**Android**

- Node 22.11 or later, Android Studio with JDK 17 and an Android SDK
- An Android 7.0 (API 24) or later device or emulator. Test the live camera on a device.

**iOS**

- Node 22.11 or later, Xcode 16 or later, CocoaPods
- An iPhone or iPad with iOS 16 or later

The SDK runs on Android (arm64-v8a, armeabi-v7a, x86, x86_64), iOS devices (arm64) and the iOS Simulator (arm64 and x86_64). The x86 and x86_64 libraries have not been tested yet.

## Build and run

1. Clone the repository. Get the packages for the sample app:

   ```sh
   cd palm_demo
   npm install
   ```

2. Start Metro, then run the app on a device from another terminal:

   ```sh
   npm start                 # port 8082
   npm run android           # or: cd ios && pod install && cd .. && npm run ios
   ```

For an iPhone, first open `palm_demo/ios/PalmDemo.xcworkspace` and choose your development team under **Signing & Capabilities**.

## Licenses

The SDK needs a license to run. Pass it as a string that starts with `QSVL1.`. A license is for one
platform and covers the application IDs or bundle identifiers it names, so Android and iOS each need
their own. The sample app includes development licenses (`palm_demo/src/config.ts`), valid through
December 31, 2027, which do not unlock your own app.

### Get a license

**Free 30-day trial (self-service).** Sign up at the [License Portal](https://lic.qazsmartvision.com/)
with your company name and work email. The sign-in code arrives by email. Then:

1. Choose **Palm SDK** and **Android** or **iOS**.
2. Enter your application ID or bundle identifier, for example `com.yourcompany.yourapp`. You can
   enter several, one per line or separated by commas, or a prefix ending in `.*` to cover every
   identifier under it.
3. Click **Generate trial license**. The key appears in a dialog. Copy it, and it stays under
   **License history**. Download the `.txt` file if you prefer.

iOS bundle identifiers use letters, digits, hyphens and dots, and must not contain underscores.

**Perpetual license (paid).** For a license with no expiry date, or for longer terms, email
[info@qazsmartvision.com](mailto:info@qazsmartvision.com) with your company, the platforms you need,
and your application IDs. Our team issues the license after payment.

The SDK includes ncnn (BSD-3-Clause), and OpenMP on iOS.

## Support

Questions about the SDK, licenses or the sample: [info@qazsmartvision.com](mailto:info@qazsmartvision.com).
