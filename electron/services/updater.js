
"use strict";

const { autoUpdater } = require("electron-updater");
const { app } = require("electron");

// Keep disabled until VYRA releases are digitally signed.
const AUTO_UPDATES_ENABLED = false;

let sendToWindow = () => {};
let initialized = false;
let checkTimer = null;

function sendStatus(status, extra = {}) {
  try {
    sendToWindow("update:status", { status, ...extra });
  } catch (error) {
    console.error("[VYRA Updater] Failed to send status:", error);
  }
}

function initializeUpdater(send) {
  if (initialized || !app.isPackaged || process.platform !== "win32") {
    return;
  }

  initialized = true;
  sendToWindow = typeof send === "function" ? send : () => {};

  if (!AUTO_UPDATES_ENABLED) {
    sendStatus("error", {
      message:
        "Automatic updates are temporarily unavailable in this unsigned build. Please install new versions manually from the official VYRA releases page."
    });

    console.info(
      "[VYRA Updater] Automatic updates disabled until code signing is configured."
    );

    return;
  }

  // Keep signature verification enabled for signed public releases.
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.verifyUpdateCodeSignature = true;

  autoUpdater.on("checking-for-update", () => {
    sendStatus("checking");
  });

  autoUpdater.on("update-available", (info) => {
    sendStatus("available", {
      version: info.version
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    sendStatus("latest", {
      version: info.version
    });
  });

  autoUpdater.on("error", (error) => {
    sendStatus("error", {
      message: String(error.message || error).slice(0, 200)
    });
  });

  checkTimer = setTimeout(() => {
    checkForUpdates();
  }, 12000);
}

function checkForUpdates() {
  if (!initialized) {
    return Promise.resolve(null);
  }

  if (!AUTO_UPDATES_ENABLED) {
    sendStatus("error", {
      message:
        "Automatic updates are disabled. Please download the latest VYRA installer manually."
    });

    return Promise.resolve(null);
  }

  return autoUpdater.checkForUpdates().catch((error) => {
    console.error("[VYRA Updater] Update check failed:", error);
    return null;
  });
}

function disposeUpdater() {
  if (checkTimer) {
    clearTimeout(checkTimer);
  }

  checkTimer = null;
}

module.exports = {
  initializeUpdater,
  checkForUpdates,
  disposeUpdater
};
