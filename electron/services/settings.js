"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");

const PRESETS = ["arctic", "violet", "emerald", "amber", "rose", "graphite"];
const DEFAULTS = Object.freeze({
  glass: 70,
  themeMode: "auto",
  manualAccent: "arctic",
  startWithWindows: false,
  shortcut: "CommandOrControl+Alt+V",
  dnd: false, // do not disturb: nothing pops up except calls
  hideContent: false, // show who/where but not the message text
  calendarUrl: "" // secret iCal (.ics) address, https only
});

/** Returns only known keys with valid values; anything else is dropped. */
function sanitize(input, base = DEFAULTS) {
  const out = { ...base };
  if (!input || typeof input !== "object") return out;
  if (typeof input.glass === "number" && Number.isFinite(input.glass)) out.glass = Math.round(Math.min(100, Math.max(0, input.glass)));
  if (input.themeMode === "auto" || input.themeMode === "manual") out.themeMode = input.themeMode;
  if (PRESETS.includes(input.manualAccent)) out.manualAccent = input.manualAccent;
  if (typeof input.startWithWindows === "boolean") out.startWithWindows = input.startWithWindows;
  if (typeof input.shortcut === "string" && /^[A-Za-z0-9+]{1,40}$/.test(input.shortcut)) out.shortcut = input.shortcut;
  if (typeof input.dnd === "boolean") out.dnd = input.dnd;
  if (typeof input.hideContent === "boolean") out.hideContent = input.hideContent;
  if (typeof input.calendarUrl === "string") {
    const u = input.calendarUrl.trim().replace(/^webcal:\/\//i, "https://");
    if (u === "" || (u.length <= 800 && /^https:\/\/[^\s]+$/i.test(u))) out.calendarUrl = u;
  }
  return out;
}

class SettingsStore {
  constructor() {
    this.file = path.join(app.getPath("userData"), "settings.json");
    this.value = { ...DEFAULTS };
    this.timer = null;
    try {
      this.value = sanitize(JSON.parse(fs.readFileSync(this.file, "utf8")));
    } catch {
      /* first run or unreadable file: defaults */
    }
  }
  get() {
    return { ...this.value };
  }
  patch(partial) {
    this.value = sanitize(partial, this.value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 300);
    return this.get();
  }
  flush() {
    clearTimeout(this.timer);
    try {
      const tmp = this.file + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(this.value, null, 2));
      fs.renameSync(tmp, this.file); // atomic: never leaves a half-written settings file
    } catch (err) {
      console.error("[settings] save failed:", err.message);
    }
  }
}

module.exports = { SettingsStore, sanitize, DEFAULTS };
