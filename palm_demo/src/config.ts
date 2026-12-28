import { Platform } from 'react-native';

// Palm SDK development licenses for this app (ai.qazsmartvision.palmdemo), valid through
// 2027-12-31. A license is tied to one platform and app ID.
const licenses = {
  android:
    'QSVL1.bGljZW5zZWU9UWF6U21hcnRWaXNpb24gUGFsbSBEZW1vCnByb2R1Y3Q9cGFsbQpwbGF0Zm9ybT1hbmRyb2lkCmFwcD1haS5xYXpzbWFydHZpc2lvbi5wYWxtZGVtbwpleHBpcmVzPTIwMjctMTItMzEK.YWEEPK7xSbmdjr3FUkGfXWb3MCJXFbao5f8G/YaEpcM+dGNYGTZ29UBArTZgDXmWit0eTgLweLxQ+uOTYPk5BQ==',
  ios:
    'QSVL1.bGljZW5zZWU9UWF6U21hcnRWaXNpb24gUGFsbSBEZW1vCnByb2R1Y3Q9cGFsbQpwbGF0Zm9ybT1pb3MKYXBwPWFpLnFhenNtYXJ0dmlzaW9uLnBhbG1kZW1vCmV4cGlyZXM9MjAyNy0xMi0zMQo=.Oga+opI2jXA/6Ljy1U8XwWbrOugVrr/Hko/Uv9wojTMDc5gu5SC8yZTYnzFbojDr1cEmaXHHvwjNsw5fxFMDCw==',
};

export const Config = {
  license: Platform.OS === 'ios' ? licenses.ios : licenses.android,
  /** Number of candidates shown on the identify screen. */
  topMatches: 3,
  /** Photos are downscaled to this longest edge before analysis. */
  maxImageEdge: 1600,
  /** Scores above this are the same palm. */
  matchThreshold: 0.71,
  /** Enrollment rejects palms blurrier than this. */
  minSharpness: 0.4,
};
