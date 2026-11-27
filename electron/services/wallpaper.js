"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { EventEmitter } = require("node:events");
const { nativeImage } = require("electron");

function themesDir() {
  return path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Themes");
}

function registryWallpaper() {
  return new Promise((resolve) => {
    execFile("reg", ["query", "HKCU\\Control Panel\\Desktop", "/v", "WallPaper"], { windowsHide: true }, (err, out) => {
      if (err) return resolve(null);
      const m = /WallPaper\s+REG_SZ\s+(.+)/i.exec(out);
      resolve(m ? m[1].trim() : null);
    });
  });
}

/**
 * Finds the current wallpaper and returns a small PNG data URL for the renderer's colour engine,
 * or null for solid colours, slideshows we cannot read, or non-Windows systems.
 */
async function readWallpaperDataUrl() {
  if (process.platform !== "win32") return null;
  const candidates = [await registryWallpaper(), path.join(themesDir(), "TranscodedWallpaper")];
  for (const file of candidates) {
    if (!file) continue;
    try {
      let img = nativeImage.createFromPath(file);
      if (img.isEmpty()) {
        // TranscodedWallpaper has no extension; decode it from bytes.
        img = nativeImage.createFromBuffer(fs.readFileSync(file));
      }
      if (img.isEmpty()) continue;
      return img.resize({ width: 96, quality: "good" }).toDataURL();
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

/** Emits "changed" (data URL | null) when Windows rewrites the transcoded wallpaper. No polling. */
class WallpaperWatcher extends EventEmitter {
  constructor() {
    super();
    this.watcher = null;
    this.timer = null;
  }
  start() {
    if (process.platform !== "win32") return;
    try {
      this.watcher = fs.watch(themesDir(), (_event, name) => {
        if (name && !/TranscodedWallpaper|\.theme$/i.test(String(name))) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(async () => this.emit("changed", await readWallpaperDataUrl()), 700);
      });
      this.watcher.on("error", () => {});
    } catch (err) {
      console.error("[wallpaper] watch failed:", err.message);
    }
  }
  dispose() {
    clearTimeout(this.timer);
    if (this.watcher) this.watcher.close();
    this.watcher = null;
    this.removeAllListeners();
  }
}

module.exports = { readWallpaperDataUrl, WallpaperWatcher };
