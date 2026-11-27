export interface Palette {
  dominant: string;
  secondary: string;
  accent: string;
  complementary: string;
  temperature: "warm" | "cool" | "neutral";
  /** 0..1 average chroma of the image. */
  saturation: number;
  /** 0..1 average lightness. */
  brightness: number;
  monochrome: boolean;
}

export const DEFAULT_PALETTE: Palette = {
  dominant: "#c9ced6",
  secondary: "#8a909b",
  accent: "#f2f2f5",
  complementary: "#aab0ba",
  temperature: "neutral",
  saturation: 0,
  brightness: 0.5,
  monochrome: true
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return "#" + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}

const hueDist = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

interface Cand { h: number; s: number; l: number; w: number; chroma: number }

/**
 * Colour-bucket histogram (4 bits per channel) with per-bucket mean colour. Picks the dominant, a distinct
 * secondary and a vivid accent, then clamps saturation and lightness so the result is never muddy or neon.
 * Never uses a single average pixel. Expects RGBA bytes (canvas ImageData order).
 */
export function extractPalette(rgba: ArrayLike<number>): Palette {
  const count = new Uint32Array(4096);
  const sum = new Float64Array(4096 * 3);
  let total = 0, chromaSum = 0, lightSum = 0, warm = 0, cool = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    count[key]++;
    sum[key * 3] += r; sum[key * 3 + 1] += g; sum[key * 3 + 2] += b;
    total++;
    const [h, , l] = rgbToHsl(r, g, b);
    const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    chromaSum += chroma;
    lightSum += l;
    if (chroma > 0.12) {
      if (h < 75 || h >= 320) warm += chroma;
      else if (h >= 150 && h < 270) cool += chroma;
    }
  }
  if (total === 0) return DEFAULT_PALETTE;

  const saturation = chromaSum / total;
  const brightness = lightSum / total;
  const temperature = warm > cool * 1.25 ? "warm" : cool > warm * 1.25 ? "cool" : "neutral";

  if (saturation < 0.08) {
    // Monochrome wallpaper: silver, graphite, pearl.
    return {
      ...DEFAULT_PALETTE,
      dominant: hslToHex(215, 0.1, clamp(brightness + 0.2, 0.62, 0.82)),
      secondary: hslToHex(215, 0.06, 0.52),
      saturation, brightness, temperature: "neutral"
    };
  }

  const cands: Cand[] = [];
  for (let k = 0; k < 4096; k++) {
    const n = count[k];
    if (!n) continue;
    const r = sum[k * 3] / n, g = sum[k * 3 + 1] / n, b = sum[k * 3 + 2] / n;
    const [h, s, l] = rgbToHsl(r, g, b);
    cands.push({ h, s, l, w: n / total, chroma: (Math.max(r, g, b) - Math.min(r, g, b)) / 255 });
  }
  const lightPenalty = (l: number) => (l < 0.08 || l > 0.95 ? 0.08 : l < 0.15 || l > 0.9 ? 0.5 : 1);
  const score = (c: Cand) => c.w * (0.2 + c.chroma) * lightPenalty(c.l);
  cands.sort((a, b) => score(b) - score(a));

  const dom = cands[0];
  const sec = cands.find((c) => hueDist(c.h, dom.h) >= 30 && c.w >= 0.01 && c.chroma > 0.1) ?? { ...dom, h: dom.h + 32 };
  const accentPool = cands.filter((c) => c.w >= 0.004 && hueDist(c.h, dom.h) >= 20 && lightPenalty(c.l) > 0.4);
  accentPool.sort((a, b) => b.chroma * Math.sqrt(b.w) - a.chroma * Math.sqrt(a.w));
  const acc = accentPool[0] ?? { ...dom, h: dom.h - 24 };

  return {
    dominant: hslToHex(dom.h, clamp(dom.s, 0.38, 0.78), clamp(dom.l, 0.5, 0.64)),
    secondary: hslToHex(sec.h, clamp(sec.s, 0.35, 0.72), clamp(sec.l, 0.55, 0.7)),
    accent: hslToHex(acc.h, clamp(acc.s, 0.45, 0.82), clamp(acc.l, 0.58, 0.72)),
    complementary: hslToHex(dom.h + 180, 0.5, 0.63),
    temperature, saturation, brightness, monochrome: false
  };
}

export const PRESET_HUES: Record<string, number | null> = {
  arctic: 205, violet: 265, emerald: 152, amber: 36, rose: 340, graphite: null
};

/** Manual mode: build a full palette from one hue so every surface still updates consistently. */
export function paletteFromPreset(name: string): Palette {
  const hue = PRESET_HUES[name];
  if (hue == null) return DEFAULT_PALETTE;
  return {
    dominant: hslToHex(hue, 0.62, 0.58),
    secondary: hslToHex(hue + 28, 0.55, 0.64),
    accent: hslToHex(hue - 24, 0.7, 0.68),
    complementary: hslToHex(hue + 180, 0.5, 0.62),
    temperature: hue < 75 || hue >= 320 ? "warm" : "cool",
    saturation: 0.6, brightness: 0.55, monochrome: false
  };
}
