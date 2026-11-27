"use strict";
const fs = require("node:fs");
const path = require("node:path");

let dir = null;

/** Appends to <userData>/logs/<name>.log (capped). Never throws. */
function log(name, message) {
  try {
    const { app } = require("electron");
    dir = dir || path.join(app.getPath("userData"), "logs");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${name}.log`);
    try {
      if (fs.statSync(file).size > 200_000) fs.truncateSync(file, 0);
    } catch { /* file does not exist yet */ }
    fs.appendFileSync(file, `${new Date().toISOString()} ${message}\n`);
  } catch { /* logging must never break the app */ }
}

const logDir = () => dir;
module.exports = { log, logDir };
