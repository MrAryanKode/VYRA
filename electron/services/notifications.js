
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const {
  parseToast,
  appName,
  categorize,
  getCallDetails
} = require("./toast");

const FILETIME_EPOCH_MS = 11644473600000;
const FRESH_MS = 90_000;
const HISTORY_MAX = 30;

const WATCH_DEBOUNCE_MS = 50;
const SAFETY_SCAN_MS = 2000;
const DUPLICATE_WINDOW_MS = 8000;

const wpnDir = () =>
  path.join(
    process.env.LOCALAPPDATA || "",
    "Microsoft",
    "Windows",
    "Notifications"
  );

/**
 * Reads Windows notification database safely using a temporary copy.
 */
function readRows(dir, tmpRoot = os.tmpdir()) {
  let DatabaseSync;

  try {
    ({ DatabaseSync } = require("node:sqlite"));
  } catch {
    throw new Error(
      "This Electron build has no built-in SQLite (node:sqlite)."
    );
  }

  const src = path.join(dir, "wpndatabase.db");

  if (!fs.existsSync(src)) {
    throw new Error("Windows notification store not found.");
  }

  const tmp = fs.mkdtempSync(
    path.join(tmpRoot, "vyra-wpn-")
  );

  const copy = path.join(tmp, "wpn.db");
  let db;

  try {
    fs.copyFileSync(src, copy);

    // The WAL contains recent notifications.
    const wal = src + "-wal";

    if (fs.existsSync(wal)) {
      fs.copyFileSync(wal, copy + "-wal");
    }

    db = new DatabaseSync(copy);

    const cols = new Set(
      db.prepare("PRAGMA table_info(Notification)").all()
        .map((c) => c.name)
    );

    for (const need of [
      "Id",
      "HandlerId",
      "Type",
      "Payload",
      "ArrivalTime"
    ]) {
      if (!cols.has(need)) {
        throw new Error(
          `Unexpected notification store layout (missing ${need}).`
        );
      }
    }

    const rows = db.prepare(`
      SELECT
        n.Id AS id,
        n.Payload AS payload,
        n.ArrivalTime / 10000 AS arrival,
        h.PrimaryId AS aumid
      FROM Notification n
      LEFT JOIN NotificationHandler h
        ON h.RecordId = n.HandlerId
      WHERE n.Type = 'toast'
      ORDER BY n.Id DESC
      LIMIT 250
    `).all();

    return rows.map((r) => ({
      id: Number(r.id),

      payload:
        r.payload == null
          ? ""
          : Buffer.from(r.payload)
              .toString("utf8")
              .replace(/^\uFEFF/, ""),

      arrivedAt:
        r.arrival > 0
          ? Math.round(
              Number(r.arrival) - FILETIME_EPOCH_MS
            )
          : Date.now(),

      aumid:
        typeof r.aumid === "string"
          ? r.aumid
          : ""
    }));

  } finally {
    try {
      if (db) db.close();
    } catch {
      // Ignore cleanup errors.
    }

    fs.rmSync(tmp, {
      recursive: true,
      force: true
    });
  }
}

/** Converts raw Windows rows into VYRA notifications. */
function toNotification(row) {
  const t = parseToast(row.payload);

  if (!t.title && !t.body) return null;

  const app = appName(row.aumid || "");
  const category = categorize(app, t.scenario, t.title, t.body);
  const call = getCallDetails(t.title, t.body);

  return {
    id: String(row.id),
    aumid: row.aumid,
    app,
    title: (call?.caller || t.title).slice(0, 160),
    body: (call?.label || t.body).slice(0, 400),
    category,
    arrivedAt: row.arrivedAt
  };
}
/**
 * Windows notification database watcher.
 *
 * fs.watch is the primary trigger.
 * A 2-second safety scan catches missed filesystem events.
 *
 * IMPORTANT:
 * Windows notification history does not provide reliable live
 * call state. A notification disappearing from the database
 * does not prove that a call has ended.
 */
class NotificationService extends EventEmitter {
  constructor({ log = () => {}, dir = wpnDir() } = {}) {
    super();

    this.log = log;
    this.dir = dir;

    this.lastId = 0;
    this.baselined = false;

    this.history = [];

    // Tracks incoming-call notification IDs.
    // These are not removed merely because a row disappears.
    this.activeCalls = new Set();

    // Duplicate notification protection.
    this.recent = new Map();

    this.watcher = null;
    this.debounce = null;
    this.safety = null;

    this.errors = 0;
    this.disposed = false;
  }

  start() {
    if (
      process.platform !== "win32" &&
      !process.env.VYRA_FORCE_NOTIFS
    ) {
      this.emit("status", {
        ok: false,
        reason: "Notification capture needs Windows."
      });

      return;
    }

    // Register watcher BEFORE the initial scan.
    try {
      this.watcher = fs.watch(
        this.dir,
        (_event, name) => {
          if (
            name &&
            !/^wpndatabase/i.test(String(name))
          ) {
            return;
          }

          this.scheduleScan();
        }
      );

      this.watcher.on("error", (e) => {
        this.log(`watch error: ${e.message}`);

        try {
          this.watcher?.close();
        } catch {}

        this.watcher = null;
      });

    } catch (err) {
      this.log(`watch failed: ${err.message}`);
    }

    // Initial scan establishes the baseline and restores
    // recent notification history.
    this.scan();

    // Safety fallback for missed filesystem events.
    this.safety = setInterval(
      () => this.scan(),
      SAFETY_SCAN_MS
    );
  }

  scheduleScan() {
    if (this.disposed) return;

    clearTimeout(this.debounce);

    this.debounce = setTimeout(() => {
      this.debounce = null;
      this.scan();
    }, WATCH_DEBOUNCE_MS);
  }

  scan() {
    if (this.disposed) return;

    let rows;

    try {
      rows = readRows(this.dir);

      this.errors = 0;

      this.emit("status", {
        ok: true
      });

    } catch (err) {
      this.errors++;

      this.log(`read failed: ${err.message}`);

      if (this.errors === 3) {
        this.emit("status", {
          ok: false,
          reason: err.message
        });
      }

      return;
    }

    this.handle(rows);
  }

  /**
   * Creates a stable key for duplicate detection.
   */
  notificationKey(n) {
    return `${n.app}|${n.title}|${n.body}`;
  }

  /**
   * Removes expired duplicate records.
   */
  pruneRecent(now = Date.now()) {
    for (const [key, timestamp] of this.recent) {
      if (now - timestamp > 60_000) {
        this.recent.delete(key);
      }
    }

    if (this.recent.size > 200) {
      this.recent.clear();
    }
  }

  /**
   * Adds a notification to history and emits it.
   */
  rememberAndEmit(n) {
    const now = Date.now();
    const key = this.notificationKey(n);
    const seen = this.recent.get(key);

    if (
      seen &&
      now - seen < DUPLICATE_WINDOW_MS
    ) {
      return false;
    }

    this.recent.set(key, now);
    this.pruneRecent(now);

    this.history.unshift(n);

    this.history.length = Math.min(
      this.history.length,
      HISTORY_MAX
    );

    if (n.category === "call") {
      this.activeCalls.add(n.id);
    }

    this.log(
      `notification ${n.id} ${n.app} [${n.category}]`
    );

    this.emit("notification", n);

    return true;
  }

  /**
   * Restores recent notifications when VYRA starts.
   *
   * Recent notifications populate history.
   * Recent incoming calls are also emitted so the island
   * can display them after startup.
   *
   * Old notifications are not replayed.
   */
  restoreStartupHistory(rows) {
    const now = Date.now();

    const recentRows = rows
      .filter((r) => {
        const age = now - r.arrivedAt;

        return age >= 0 && age <= FRESH_MS;
      })
      .sort((a, b) => b.arrivedAt - a.arrivedAt);

    const restored = [];

    for (const row of recentRows) {
      const n = toNotification(row);

      if (!n) continue;

      restored.push(n);

      // Remember restored entries to avoid immediately
      // displaying duplicates during the next scan.
      this.recent.set(
        this.notificationKey(n),
        now
      );

      if (n.category === "call") {
        this.activeCalls.add(n.id);
      }
    }

    this.history = restored.slice(0, HISTORY_MAX);

    // Emit only recent incoming calls.
    // Ordinary notifications are restored in history
    // without replaying their animations.
    for (const n of [...restored].reverse()) {
      if (n.category === "call") {
        this.log(
          `restored incoming call ${n.id} ${n.app}`
        );

        this.emit("notification", n);
      }
    }

    this.pruneRecent(now);
  }

  handle(rows) {
    if (!Array.isArray(rows)) return;

    // First scan: establish baseline and restore recent history.
    if (!this.baselined) {
      this.lastId = rows.reduce(
        (m, r) => Math.max(m, Number(r.id) || 0),
        0
      );

      this.baselined = true;

      this.restoreStartupHistory(rows);

      this.log(
        `notification baseline established (${rows.length} rows)`
      );

      return;
    }

    // Do NOT infer call termination from missing database rows.
    // The query is limited to recent entries and Windows does
    // not expose reliable call-state information here.

    const fresh = rows
      .filter((r) => Number(r.id) > this.lastId)
      .sort((a, b) => a.id - b.id);

    for (const row of fresh) {
      this.lastId = Math.max(
        this.lastId,
        Number(row.id) || 0
      );

      const age = Date.now() - row.arrivedAt;

      if (age < 0 || age > FRESH_MS) {
        continue;
      }

      const n = toNotification(row);

      if (!n) continue;

      this.rememberAndEmit(n);
    }

    this.pruneRecent();
  }

  dispose() {
    this.disposed = true;

    clearTimeout(this.debounce);
    clearInterval(this.safety);

    if (this.watcher) {
      try {
        this.watcher.close();
      } catch {}
    }

    this.watcher = null;

    this.removeAllListeners();
  }
}

module.exports = {
  NotificationService,
  readRows,
  toNotification,
  wpnDir
};
void 0;
