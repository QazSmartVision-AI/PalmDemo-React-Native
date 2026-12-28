import { PermissionsAndroid, Platform, requireNativeComponent, type ViewProps } from 'react-native';
import Native from './NativeQsvpalm';

/** A palm in the pixels of the upright image it was found in. */
export interface Palm {
  left: number;
  top: number;
  right: number;
  bottom: number;
  confidence: number;
  /** False when the hand side contradicts the landmarks, for example the back of the hand. */
  usable: boolean;
}

export interface Photo {
  width: number;
  height: number;
  palm: Palm | null;
  /** Higher is sharper. Present when the palm is usable. */
  sharpness?: number;
  /** 512 bytes, base64. Present when the palm is usable. */
  template?: string;
  /** A small JPEG of the photo, base64. */
  preview?: string;
}

/** One analyzed camera frame. */
export interface Frame {
  width: number;
  height: number;
  palm: Palm | null;
  detectMs: number;
  /** True when the preview, and so the overlay, is mirrored. */
  mirrored: boolean;
}

export interface Extraction {
  sharpness?: number;
  /** Absent when the palm is blurrier than asked for. */
  template?: string;
  extractMs?: number;
}

export const applicationId = () => Native.applicationId();
export const create = (license: string) => Native.create(license);
export const analyzePhoto = (path: string, maxEdge = 1600) =>
  Native.analyzePhoto(path, maxEdge) as Promise<Photo>;
export const extractFrame = (wantSharpness = false, minSharpness = 0) =>
  Native.extractFrame(wantSharpness, minSharpness) as Promise<Extraction>;
export const releaseFrame = () => Native.releaseFrame();
export const scores = (probe: string, templates: string[]) => Native.scores(probe, templates);
export const verify = async (a: string, b: string) => (await Native.scores(a, [b]))[0]!;

export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true; // iOS asks when the camera starts.
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export interface PalmCameraProps extends ViewProps {
  facing: 'front' | 'back';
  active: boolean;
  /**
   * A frame was analyzed. No other frame is analyzed until releaseFrame() is called, so that
   * extractFrame() reads this one.
   */
  onFrame?: (event: { nativeEvent: Frame }) => void;
  onError?: (event: { nativeEvent: { message: string } }) => void;
}

export const PalmCamera = requireNativeComponent<PalmCameraProps>('QsvpalmCameraView');
