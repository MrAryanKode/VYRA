import type { LayoutKey } from "./machine";

export interface Box {
  w: number;
  h: number;
  r: number;
}

/** Sizes in CSS pixels. The native window never resizes; only the pill inside it morphs. */
export const BOXES: Record<LayoutKey, Box> = {
  idle: { w: 120, h: 34, r: 17 },
  "idle-hover": { w: 150, h: 38, r: 19 },
  music: { w: 224, h: 38, r: 19 },
  "music-hover": { w: 240, h: 42, r: 21 },
  paused: { w: 168, h: 38, r: 19 },
  "paused-hover": { w: 184, h: 42, r: 21 },
  "expanded-media": { w: 440, h: 178, r: 36 },
  "expanded-empty": { w: 360, h: 112, r: 34 },
  settings: { w: 400, h: 398, r: 34 },
  agenda: { w: 420, h: 430, r: 34 },
  tools: { w: 420, h: 430, r: 34 },
  notification: { w: 412, h: 92, r: 32 },
  call: { w: 412, h: 112, r: 36 },
  charging: { w: 360, h: 104, r: 32 }
};

/** The native window holds the largest box plus room for the ambient glow. */
export const WINDOW_W = 560;
export const WINDOW_H = 560;
export const TOP_MARGIN = 10;
