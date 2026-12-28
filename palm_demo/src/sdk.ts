import { create } from 'react-native-qsvpalm';
import { Config } from './config';

let loaded: Promise<void> | undefined;

/** Loads the SDK on first use with this app's license; rejects if the license can't be used. */
export const getSdk = () =>
  (loaded ??= create(Config.license).catch((error) => {
    loaded = undefined; // try again next time
    throw error;
  }));
