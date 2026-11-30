
"use strict";

const { contextBridge, ipcRenderer } = require("electron");

// The only surface the renderer can reach.
// No Node.js access and no raw ipcRenderer exposure.
const on = (channel, cb) => {
  const handler = (_e, payload) => cb(payload);

  ipcRenderer.on(channel, handler);

  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld("vyra", {
  // Updates
  checkForUpdates: () =>
    ipcRenderer.invoke("updates:check"),

  onUpdateStatus: (cb) =>
    on("update:status", cb),

  // Settings
  getSettings: () =>
    ipcRenderer.invoke("settings:get"),

  setSettings: (patch) =>
    ipcRenderer.invoke("settings:set", patch),

  // Media controls
  mediaCommand: (cmd) =>
    ipcRenderer.invoke("media:command", cmd),

  // Seek to a playback position in milliseconds.
  seekMedia: (positionMs) => {
    const position = Number(positionMs);

    if (
      !Number.isFinite(position) ||
      position < 0 ||
      !Number.isSafeInteger(Math.round(position))
    ) {
      return Promise.resolve(false);
    }

    return ipcRenderer.invoke(
      "media:command",
      `seek:${Math.round(position)}`
    );
  },

  getMedia: () =>
    ipcRenderer.invoke("media:get"),

  onMedia: (cb) =>
    on("media:update", cb),

  // Wallpaper
  getWallpaper: () =>
    ipcRenderer.invoke("wallpaper:get"),

  setInteractive: (v) =>
    ipcRenderer.send("island:interactive", v === true),

  onWallpaper: (cb) =>
    on("wallpaper:changed", cb),

  // Notifications
  getNotifications: () =>
    ipcRenderer.invoke("notif:history"),

  onNotification: (cb) =>
    on("notif:new", cb),

  onNotificationIcon: (cb) =>
    on("notif:icon", cb),

  onNotificationEnd: (cb) =>
    on("notif:end", cb),

  onNotifStatus: (cb) =>
    on("notif:status", cb),

  // Calendar
  getCalendar: () =>
    ipcRenderer.invoke("calendar:get"),

  onCalendar: (cb) =>
    on("calendar:update", cb),

  onCalendarAlert: (cb) =>
    on("calendar:alert", cb),

  // Applications
  openApp: (id) =>
    ipcRenderer.invoke(
      "app:open",
      typeof id === "string" ? id : ""
    ),

  // System controls
  systemAction: (action) =>
    ipcRenderer.invoke("system:action", action),

  getSystemSnapshot: () =>
    ipcRenderer.invoke("system:snapshot"),

  // Battery and power
  getPowerStatus: () =>
    ipcRenderer.invoke("power:get"),

  onPower: (cb) =>
    on("power:update", cb),

  // Window controls
  setFocusable: (v) =>
    ipcRenderer.send("island:focusable", v === true),

  onToggle: (cb) =>
    on("island:toggle", () => cb())
});
