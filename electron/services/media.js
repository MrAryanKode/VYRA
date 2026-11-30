
"use strict";

const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { EventEmitter } = require("node:events");
const path = require("node:path");

const COMMANDS = new Set([
  "toggle",
  "play",
  "pause",
  "next",
  "prev"
]);

const STATUSES = new Set([
  "playing",
  "paused",
  "stopped"
]);

const str = (v, max = 300) =>
  typeof v === "string" ? v.slice(0, max) : "";

const num = (v) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.round(v)
    : 0;

/**
 * Validates one line from the helper.
 * Returns null for lines that carry no media state.
 */
function parseLine(line) {
  let m;

  try {
    m = JSON.parse(line.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }

  if (!m || typeof m !== "object") return null;

  if (m.type === "none") {
    return { type: "none" };
  }

  if (m.type === "fatal") {
    return {
      type: "unavailable",
      reason:
        str(m.message, 200) ||
        "The media helper failed to start."
    };
  }

  if (m.type !== "session" || !STATUSES.has(m.status)) {
    return null;
  }

  const thumb =
    typeof m.thumb === "string" &&
    /^data:image\/(png|jpeg|gif|bmp|webp);base64,[A-Za-z0-9+/=]+$/.test(
      m.thumb
    )
      ? m.thumb
      : m.thumb === null
        ? null
        : undefined;

  return {
    type: "session",
    app: str(m.app, 120),
    title: str(m.title),
    artist: str(m.artist),
    album: str(m.album),
    status: m.status,
    positionMs: num(m.positionMs),
    durationMs: num(m.durationMs),
    trackKey: str(m.trackKey, 600),
    canPrev: m.canPrev === true,
    canNext: m.canNext === true,
    canToggle: m.canToggle === true,
    thumb
  };
}

const WATCHDOG_MS = 12000;

/**
 * Talks to Windows Global System Media Transport Controls
 * through a persistent PowerShell helper.
 *
 * Emits "message".
 * The last message is cached so a window that loads late
 * still gets the current state.
 *
 * Supported commands:
 * toggle, play, pause, next, prev, seek:<milliseconds>
 */
class MediaService extends EventEmitter {
  constructor({ log = () => {} } = {}) {
    super();

    this.log = log;
    this.child = null;
    this.disposed = false;
    this.failures = 0;
    this.restartTimer = null;
    this.watchdog = null;
    this.last = null;
    this.lastStderr = "";

    this.script = path
      .join(__dirname, "..", "helpers", "media.ps1")
      .replace(
        "app.asar" + path.sep,
        "app.asar.unpacked" + path.sep
      );
  }

  publish(msg) {
    this.last = msg;
    this.emit("message", msg);
  }

  start() {
    if (this.disposed) return;

    if (process.platform !== "win32") {
      return this.publish({
        type: "unavailable",
        reason: "Media sessions need Windows."
      });
    }

    const startedAt = Date.now();

    this.log(`starting helper ${this.script}`);

    const child = spawn(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        this.script
      ],
      {
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"]
      }
    );

    this.child = child;

    clearTimeout(this.watchdog);

    this.watchdog = setTimeout(() => {
      this.log("watchdog: helper produced no output");

      this.publish({
        type: "unavailable",
        reason:
          "The media helper is not responding. See logs/media.log in the VYRA data folder."
      });
    }, WATCHDOG_MS);

    createInterface({ input: child.stdout }).on(
      "line",
      (line) => {
        clearTimeout(this.watchdog);

        this.log(
          `< ${
            line.length > 160
              ? line.slice(0, 160) + "..."
              : line
          }`
        );

        const msg = parseLine(line);

        if (msg) {
          this.publish(msg);
        }
      }
    );

    child.stderr.on("data", (d) => {
      this.lastStderr = String(d).trim().slice(-300);

      this.log(`stderr: ${this.lastStderr}`);
    });

    child.stdin.on("error", () => {});

    child.on("error", (err) => {
      this.log(`spawn error: ${err.message}`);

      this.publish({
        type: "unavailable",
        reason: `Could not start PowerShell: ${err.message}`
      });
    });

    child.on("exit", (code) => {
      this.log(`helper exited with code ${code}`);

      clearTimeout(this.watchdog);

      if (this.child === child) {
        this.child = null;
      }

      if (this.disposed) return;

      this.failures =
        Date.now() - startedAt < 5000
          ? this.failures + 1
          : 0;

      if (this.failures >= 4) {
        this.publish({
          type: "unavailable",
          reason:
            this.lastStderr ||
            "The media helper keeps stopping. See logs/media.log."
        });

        return;
      }

      this.restartTimer = setTimeout(
        () => this.start(),
        1000 * Math.max(1, this.failures)
      );
    });
  }

  /**
   * Sends a validated command to the persistent PowerShell helper.
   *
   * Examples:
   * command("toggle")
   * command("next")
   * command("seek:45000")
   *
   * Seek values are milliseconds.
   */
  command(cmd) {
    if (typeof cmd !== "string") {
      return false;
    }

    const command = cmd.trim();

    const isTransportCommand = COMMANDS.has(command);

    const seekMatch = /^seek:(\d+)$/.exec(command);

    const isSeekCommand =
      seekMatch !== null &&
      Number.isSafeInteger(Number(seekMatch[1]));

    if (!isTransportCommand && !isSeekCommand) {
      this.log(`rejected invalid media command: ${command.slice(0, 80)}`);
      return false;
    }

    if (
      !this.child ||
      !this.child.stdin ||
      !this.child.stdin.writable ||
      this.child.stdin.destroyed
    ) {
      return false;
    }

    try {
      this.child.stdin.write(command + "\n");
      this.log(`command: ${command}`);
      return true;
    } catch (err) {
      this.log(`command write failed: ${err.message}`);
      return false;
    }
  }

  dispose() {
    this.disposed = true;

    clearTimeout(this.restartTimer);
    clearTimeout(this.watchdog);

    if (this.child) {
      try {
        this.child.stdin.end();
      } catch {
        // Already closed.
      }

      this.child.kill();
      this.child = null;
    }

    this.removeAllListeners();
  }
}

module.exports = {
  MediaService,
  parseLine
};
