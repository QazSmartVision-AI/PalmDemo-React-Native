import { TurboModuleRegistry, type TurboModule } from 'react-native';

// Templates cross as base64 strings.
export interface Spec extends TurboModule {
  applicationId(): Promise<string>;
  /** Checks the license and loads the models. */
  create(license: string): Promise<void>;
  /** Detects and reads the palm in a photo file. Enrolling also needs the sharpness. */
  analyzePhoto(path: string, maxEdge: number): Promise<Object>;
  /** Sharpness and template of the camera frame that the last onFrame event described. */
  extractFrame(wantSharpness: boolean, minSharpness: number): Promise<Object>;
  /** Done with the camera frame: the camera may analyze the next one. */
  releaseFrame(): void;
  /** The 1:1 score of probe against each template, each in [0, 1]. */
  scores(probe: string, templates: Array<string>): Promise<Array<number>>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('Qsvpalm');
