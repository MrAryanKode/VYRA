
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const { parseToast, appName, categorize } = require("./toast");

const FILETIME_EPOCH_MS = 11644473600000;
const FRESH_MS = 90_000;
const HISTORY_MAX = 30;

const WATCH_DEBOUNCE_MS = 50;
const SAFETY_SCAN_MS = 2000;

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
      LIMIT 60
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

  if (!t.title && !t.body) {
    return null;
  }

  const app = appName(row.aumid || "");

  return {
    id: String(row.id),
    aumid: row.aumid,
    app,
    title: t.title.slice(0, 160),
    body: t.body.slice(0, 400),
    category: categorize(
      app,
      t.scenario,
      t.title,
      t.body
    ),
    arrivedAt: row.arrivedAt
  };
}

/**
 * Windows notification database watcher.
 *
 * fs.watch is the primary trigger.
 * A 2-second safety scan catches missed filesystem events.
 */
class NotificationService extends EventEmitter {
  constructor({ log = () => {}, dir = wpnDir() } = {}) {
    super();

    this.log = log;
    this.dir = dir;

    this.lastId = 0;
    this.baselined = false;

    this.history = [];
    this.activeCalls = new Set();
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

    // Register the watcher BEFORE the initial scan.
    // This prevents a notification arriving during startup
    // from being missed between baseline and watcher setup.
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

    // Initial scan establishes the baseline.
    this.scan();

    // Safety fallback for missed Windows filesystem events.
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

  handle(rows) {
    const present = new Set(
      rows.map((r) => String(r.id))
    );

    if (!this.baselined) {
      this.lastId = rows.reduce(
        (m, r) => Math.max(m, r.id),
        0
      );

      this.baselined = true;
      return;
    }

    // Detect removed incoming-call notifications.
    for (const id of [...this.activeCalls]) {
      if (!present.has(id)) {
        this.activeCalls.delete(id);
        this.emit("end", id);
      }
    }

    const fresh = rows
      .filter((r) => r.id > this.lastId)
      .sort((a, b) => a.id - b.id);

    for (const row of fresh) {
      this.lastId = Math.max(
        this.lastId,
        row.id
      );

      if (
        Date.now() - row.arrivedAt > FRESH_MS
      ) {
        continue;
      }

      const n = toNotification(row);

      if (!n) continue;

      const key =
        `${n.app}|${n.title}|${n.body}`;

      const now = Date.now();
      const seen = this.recent.get(key);

      this.recent.set(key, now);

      if (seen && now - seen < 8000) {
        continue;
      }

      if (this.recent.size > 200) {
        this.recent.clear();
      }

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
    }
  }

  dispose() {
    this.disposed = true;

    clearTimeout(this.debounce);
    clearInterval(this.safety);

    if (this.watcher) {
      this.watcher.close();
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
