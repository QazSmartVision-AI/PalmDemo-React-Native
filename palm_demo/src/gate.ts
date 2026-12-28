import type { Palm } from 'react-native-qsvpalm';

/**
 * Where a live palm must be: guide holds the whole palm, as parts of the frame (none: anywhere
 * in it); its middle may be maxOffCenter from the frame's; it may move maxShift between frames
 * and still count as held still; minSpan is its smallest size, as a part of the short side.
 */
export interface Zone {
  guide?: { left: number; top: number; right: number; bottom: number };
  maxOffCenter: number;
  maxShift: number;
  minSpan: number;
}

/** Strict: an enrolled scan is used for every later match. */
export const ENROLLMENT: Zone = {
  guide: { left: 0.09, top: 0.15, right: 0.91, bottom: 0.85 },
  maxOffCenter: 0.1,
  maxShift: 0.07,
  minSpan: 0.5,
};
/** Loose, so that identifying stays quick: the palm only has to be whole in the frame. */
export const IDENTIFICATION: Zone = { maxOffCenter: 0, maxShift: 0.12, minSpan: 0.4 };

export const HINT_NO_PALM = 'Show your open palm';
export const HINT_STILL = 'Hold still…';
const STILL_FRAMES = 2;

/** Decides when a live frame is good enough to use. */
export class PalmGate {
  private x = 0;
  private y = 0;
  private still = 0;

  constructor(private zone: Zone) {}

  reset() {
    this.still = 0;
  }

  /** Returns the hint to show, or null when this frame can be used. */
  check(palm: Palm | null, width: number, height: number): string | null {
    const refuse = (hint: string) => {
      this.reset();
      return hint;
    };
    if (!palm) return refuse(HINT_NO_PALM);
    if (!palm.usable) return refuse('Turn your palm toward the camera');
    const { zone } = this;
    const w = palm.right - palm.left;
    const h = palm.bottom - palm.top;
    const cx = palm.left + w / 2;
    const cy = palm.top + h / 2;
    const side = Math.min(width, height);
    if (Math.max(w, h) < zone.minSpan * side) return refuse('Move your palm closer');
    const g = zone.guide;
    if (g) {
      if (w > (g.right - g.left) * width || h > (g.bottom - g.top) * height) {
        return refuse('Move your palm farther away');
      }
      if (
        palm.left < g.left * width || palm.top < g.top * height ||
        palm.right > g.right * width || palm.bottom > g.bottom * height ||
        Math.abs(cx - width / 2) > zone.maxOffCenter * width ||
        Math.abs(cy - height / 2) > zone.maxOffCenter * height
      ) {
        return refuse('Put your whole palm in the center of the frame');
      }
    } else if (palm.left < 1 || palm.top < 1 || palm.right > width - 1 || palm.bottom > height - 1) {
      return refuse('Keep your whole palm in view');
    }
    const moved = Math.hypot(cx - this.x, cy - this.y);
    this.still = this.still > 0 && moved < zone.maxShift * side ? this.still + 1 : 1;
    this.x = cx;
    this.y = cy;
    return this.still < STILL_FRAMES ? HINT_STILL : null;
  }
}

/** Whether the palm reaches the edge of the image, so part of it is probably missing. */
export function isCut(palm: Palm, width: number, height: number): boolean {
  const margin = 0.01 * Math.min(width, height);
  return palm.left < margin || palm.top < margin || palm.right > width - margin || palm.bottom > height - margin;
}
