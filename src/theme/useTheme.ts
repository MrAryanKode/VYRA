import { useEffect, useState } from "react";
import type { Settings } from "../types";
import { DEFAULT_PALETTE, extractPalette, paletteFromPreset, type Palette } from "./palette";

function paletteFromDataUrl(dataUrl: string | null): Promise<Palette> {
  if (!dataUrl) return Promise.resolve(DEFAULT_PALETTE);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 64;
      const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return resolve(DEFAULT_PALETTE);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(extractPalette(ctx.getImageData(0, 0, w, h).data));
    };
    img.onerror = () => resolve(DEFAULT_PALETTE);
    img.src = dataUrl;
  });
}

/**
 * Keeps the CSS variables in sync. Auto mode: the wallpaper tints the island, and while a track with artwork is
 * playing the artwork's colours take over (they ease back to the wallpaper afterwards). Manual mode: a preset.
 */
export function useTheme(settings: Settings | null, artUrl: string | null) {
  const [wallpaper, setWallpaper] = useState<Palette>(DEFAULT_PALETTE);
  const [art, setArt] = useState<Palette | null>(null);

  useEffect(() => {
    let alive = true;
    const apply = (url: string | null) => paletteFromDataUrl(url).then((p) => alive && setWallpaper(p));
    window.vyra.getWallpaper().then(apply).catch(() => {});
    const off = window.vyra.onWallpaper(apply);
    return () => {
      alive = false;
      off();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!artUrl) { setArt(null); return; }
    paletteFromDataUrl(artUrl).then((p) => alive && setArt(p.monochrome ? null : p));
    return () => { alive = false; };
  }, [artUrl]);

  const palette = settings?.themeMode === "manual" ? paletteFromPreset(settings.manualAccent) : art ?? wallpaper;

  useEffect(() => {
    const s = document.documentElement.style;
    s.setProperty("--c1", palette.dominant);
    s.setProperty("--c2", palette.secondary);
    s.setProperty("--c3", palette.accent);
    s.setProperty("--c4", palette.complementary);
  }, [palette]);

  useEffect(() => {
    document.documentElement.style.setProperty("--glass", String((settings?.glass ?? 70) / 100));
  }, [settings?.glass]);

  return palette;
}
