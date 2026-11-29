"use strict";
const { contextBridge, ipcRenderer } = require("electron");

// The only surface the renderer can reach. No Node, no raw ipcRenderer.
const on = (channel, cb) => {
  const handler = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld("vyra", {
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
onUpdateStatus: (cb) => on("update:status", cb),
  getSettings: () => ipcRenderer.invoke("settings:get"),
  setSettings: (patch) => ipcRenderer.invoke("settings:set", patch),
  mediaCommand: (cmd) => ipcRenderer.invoke("media:command", cmd),
  getWallpaper: () => ipcRenderer.invoke("wallpaper:get"),
  setInteractive: (v) => ipcRenderer.send("island:interactive", v === true),
  getMedia: () => ipcRenderer.invoke("media:get"),
  getNotifications: () => ipcRenderer.invoke("notif:history"),
  getCalendar: () => ipcRenderer.invoke("calendar:get"),
  openApp: (id) => ipcRenderer.invoke("app:open", typeof id === "string" ? id : ""),
  systemAction: (action) => ipcRenderer.invoke("system:action", action),
  getSystemSnapshot: () => ipcRenderer.invoke("system:snapshot"),
  getPowerStatus: () => ipcRenderer.invoke("power:get"),
  onPower: (cb) => on("power:update", cb),
  setFocusable: (v) => ipcRenderer.send("island:focusable", v === true),
  onNotification: (cb) => on("notif:new", cb),
  onNotificationIcon: (cb) => on("notif:icon", cb),
  onNotificationEnd: (cb) => on("notif:end", cb),
  onNotifStatus: (cb) => on("notif:status", cb),
  onCalendar: (cb) => on("calendar:update", cb),
  onCalendarAlert: (cb) => on("calendar:alert", cb),
  onMedia: (cb) => on("media:update", cb),
  onWallpaper: (cb) => on("wallpaper:changed", cb),
  onToggle: (cb) => on("island:toggle", () => cb())
});
