const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const dir = path.join(
  process.env.LOCALAPPDATA,
  "Microsoft",
  "Windows",
  "Notifications"
);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vyra-debug-"));
const dbPath = path.join(tmp, "debug.db");

try {
  fs.copyFileSync(path.join(dir, "wpndatabase.db"), dbPath);

  for (const ext of ["-wal", "-shm"]) {
    const source = path.join(dir, "wpndatabase.db" + ext);
    if (fs.existsSync(source)) {
      fs.copyFileSync(source, dbPath + ext);
    }
  }

  const db = new DatabaseSync(dbPath);

  const rows = db.prepare(`
    SELECT n.Id AS id, h.PrimaryId AS aumid
    FROM Notification n
    LEFT JOIN NotificationHandler h ON h.RecordId = n.HandlerId
    WHERE n.Type = 'toast'
    ORDER BY n.Id DESC
    LIMIT 12
  `).all();

  console.log("\n--- VYRA NOTIFICATION IDENTITIES ---");
  for (const row of rows) {
    console.log({
      id: String(row.id),
      aumid: row.aumid
    });
  }

  db.close();
} catch (error) {
  console.error("Diagnostic failed:", error.message);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
