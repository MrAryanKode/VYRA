import type { LayoutKey } from "./machine";

export type ProfileName = "open" | "close" | "musicIn" | "musicOut" | "hover" | "panel" | "alertIn" | "alertOut";

export interface Spring {
  type: "spring";
  stiffness: number;
  damping: number;
  mass: number;
}

const spring = (stiffness: number, damping: number, mass: number): Spring => ({ type: "spring", stiffness, damping, mass });

/**
 * One coordinator owns every dimension of the pill. Width, height and radius each get their own spring so
 * the surface stretches before it grows tall, which reads as liquid rather than as a scaled box.
 * Damping ratios: open ~0.77 (small overshoot), close ~0.97 (no bounce), musicIn ~0.68, musicOut ~0.98.
 */
export const PROFILES: Record<ProfileName, { width: Spring; height: Spring; radius: Spring }> = {
  open: { width: spring(320, 26, 0.9), height: spring(270, 25, 0.95), radius: spring(260, 28, 1) },
  close: { width: spring(380, 36, 0.9), height: spring(400, 38, 0.9), radius: spring(380, 40, 1) },
  musicIn: { width: spring(260, 22, 1), height: spring(300, 26, 1), radius: spring(260, 26, 1) },
  musicOut: { width: spring(300, 34, 1), height: spring(320, 36, 1), radius: spring(300, 36, 1) },
  hover: { width: spring(500, 32, 0.7), height: spring(500, 32, 0.7), radius: spring(500, 34, 0.7) },
  panel: { width: spring(340, 30, 0.9), height: spring(340, 30, 0.9), radius: spring(340, 32, 0.9) },
  // Alerts drop in with a lively overshoot (ratio ~0.6) and leave without bounce.
  alertIn: { width: spring(360, 20, 0.85), height: spring(330, 19, 0.9), radius: spring(300, 24, 1) },
  alertOut: { width: spring(340, 38, 0.9), height: spring(360, 40, 0.9), radius: spring(340, 40, 1) }
};

type Family = "idle" | "music" | "expanded" | "alert";
const family = (k: LayoutKey): Family =>
  k.startsWith("expanded") || k === "settings" || k === "agenda" ? "expanded"
  : k.startsWith("idle") ? "idle"
  : k === "notification" || k === "call" || k === "charging" ? "alert"
  : "music";

export function profileFor(from: LayoutKey, to: LayoutKey): ProfileName {
  const a = family(from);
  const b = family(to);
  if (a === b) return b === "expanded" || b === "alert" ? "panel" : "hover";
  if (b === "alert") return "alertIn";
  if (a === "alert") return "alertOut";
  if (b === "expanded") return "open";
  if (a === "expanded") return "close";
  if (a === "idle" && b === "music") return "musicIn";
  if (a === "music" && b === "idle") return "musicOut";
  return "open";
}

export const REDUCED_MOTION = { type: "tween" as const, duration: 0.12, ease: "linear" as const };
