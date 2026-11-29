
"use strict";

const { autoUpdater } = require("electron-updater");
const { app } = require("electron");

let sendToWindow = () => {};
let initialized = false;
let checkTimer = null;

function initializeUpdater(send) {
  if (initialized || !app.isPackaged || process.platform !== "win32") return;

  initialized = true;
  sendToWindow = send;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.verifyUpdateCodeSignature = true;

  autoUpdater.on("checking-for-update", () => {
    sendToWindow("update:status", { status: "checking" });
  });

  autoUpdater.on("update-available", (info) => {
    sendToWindow("update:status", {
      status: "available",
      version: info.version
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    sendToWindow("update:status", {
      status: "latest",
      version: info.version
    });
  });

  autoUpdater.on("error", (error) => {
    sendToWindow("update:status", {
      status: "error",
      message: String(error.message || error).slice(0, 200)
    });
  });

  checkTimer = setTimeout(() => {
    checkForUpdates();
  }, 12000);
}

function checkForUpdates() {
  if (!initialized) return Promise.resolve(null);

  return autoUpdater.checkForUpdates().catch(() => null);
}

function disposeUpdater() {
  if (checkTimer) clearTimeout(checkTimer);
  checkTimer = null;
}

module.exports = {
  initializeUpdater,
  checkForUpdates,
  disposeUpdater
};
