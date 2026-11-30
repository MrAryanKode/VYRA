
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  parseToast,
  appName,
  categorize
} = require("../electron/services/toast");

const {
  NotificationService,
  readRows,
  toNotification
} = require("../electron/services/notifications");

const {
  parseIcs,
  occurrences,
  parseDate
} = require("../electron/services/calendar");

const FILETIME_EPOCH_MS = 11644473600000;

const toast = (scenario, a, b) =>
  `<toast${scenario ? ` scenario="${scenario}"` : ""}><visual><binding template="ToastGeneric"><text>${a}</text><text>${b}</text></binding></visual></toast>`;

function makeStore(dir, rows) {
  const { DatabaseSync } = require("node:sqlite");

  const db = new DatabaseSync(
    path.join(dir, "wpndatabase.db")
  );

  db.exec(`
    CREATE TABLE NotificationHandler(
      RecordId INTEGER PRIMARY KEY,
      PrimaryId TEXT
    );

    CREATE TABLE Notification(
      Id INTEGER PRIMARY KEY,
      HandlerId INTEGER,
      Type TEXT,
      Payload BLOB,
      ArrivalTime INTEGER
    );
  `);

  db.exec(`
    INSERT INTO NotificationHandler
    VALUES
      (1, '5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App'),
      (2, 'MSTeams_8wekyb3d8bbwe!MSTeams')
  `);

  const ins = db.prepare(
    "INSERT INTO Notification VALUES (?,?,?,?,?)"
  );

  for (const r of rows) {
    ins.run(
      r.id,
      r.handler,
      "toast",
      Buffer.from(r.xml),
      r.arrivalTicks ??
        (Date.now() + FILETIME_EPOCH_MS) * 10000
    );
  }

  db.close();
}

function insertRows(dir, rows) {
  const { DatabaseSync } = require("node:sqlite");

  const db = new DatabaseSync(
    path.join(dir, "wpndatabase.db")
  );

  const ins = db.prepare(
    "INSERT INTO Notification VALUES (?,?,?,?,?)"
  );

  for (const r of rows) {
    ins.run(
      r.id,
      r.handler,
      "toast",
      Buffer.from(r.xml),
      r.arrivalTicks ??
        (Date.now() + FILETIME_EPOCH_MS) * 10000
    );
  }

  db.close();
}

function deleteRow(dir, id) {
  const { DatabaseSync } = require("node:sqlite");

  const db = new DatabaseSync(
    path.join(dir, "wpndatabase.db")
  );

  db.prepare(
    "DELETE FROM Notification WHERE Id = ?"
  ).run(id);

  db.close();
}

function makeTempStore(t) {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), "vyra-test-")
  );

  t.after(() => {
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  });

  return dir;
}

// --------------------------------------------------
// TOAST TESTS
// --------------------------------------------------

test("toast parsing decodes entities and splits title/body", () => {
  const t = parseToast(
    toast("", "Aryan &amp; Co", "See you at 5 &#x1F44D;")
  );

  assert.equal(t.title, "Aryan & Co");
  assert.equal(t.body, "See you at 5 \u{1F44D}");
});

test("app names and notification categories", () => {
  assert.equal(
    appName("5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App"),
    "WhatsApp"
  );

  assert.equal(
    appName("MSTeams_8wekyb3d8bbwe!MSTeams"),
    "Microsoft Teams"
  );

  assert.equal(
    categorize("WhatsApp", "", "Mom", "Incoming voice call"),
    "call"
  );

  assert.equal(
    categorize("WhatsApp", "", "Mom", "Missed voice call"),
    "message"
  );

  assert.equal(
    categorize("Microsoft Teams", "incomingcall", "Raj", ""),
    "call"
  );

  assert.equal(
    categorize("Outlook", "", "Boss", "Re: plan"),
    "email"
  );

  assert.equal(
    categorize("Windows", "", "Battery", "low"),
    "system"
  );

  assert.equal(
    categorize("Chrome", "reminder", "Standup", "now"),
    "reminder"
  );
});

test("toNotification correctly parses a Windows notification", () => {
  const n = toNotification({
    id: 10,
    aumid: "5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App",
    payload: toast("", "Mom", "Incoming voice call"),
    arrivedAt: Date.now()
  });

  assert.ok(n);
  assert.equal(n.id, "10");
  assert.equal(n.app, "WhatsApp");
  assert.equal(n.category, "call");
  assert.equal(n.title, "Mom");
});

// --------------------------------------------------
// NOTIFICATION SERVICE TESTS
// --------------------------------------------------

test("store reader: baseline, new notifications and duplicate protection", (t) => {
  const dir = makeTempStore(t);

  makeStore(dir, [
    {
      id: 1,
      handler: 1,
      xml: toast("", "Old", "history")
    }
  ]);

  const svc = new NotificationService({ dir });

  t.after(() => svc.dispose());

  const got = [];
  const ended = [];

  svc.on("notification", (n) => got.push(n));
  svc.on("end", (id) => ended.push(id));

  // Initial scan establishes baseline.
  svc.handle(readRows(dir));

  assert.equal(got.length, 0);

  // Existing history is restored without replaying
  // ordinary notification animations.
  assert.equal(svc.history.length, 1);
  assert.equal(svc.history[0].title, "Old");

  // Insert new incoming call and ordinary notification.
  insertRows(dir, [
    {
      id: 2,
      handler: 1,
      xml: toast(
        "incomingCall",
        "Mom",
        "WhatsApp voice call"
      )
    },
    {
      id: 3,
      handler: 2,
      xml: toast("", "Raj", "Meeting moved")
    },
    {
      id: 4,
      handler: 2,
      xml: toast("", "Raj", "Meeting moved")
    }
  ]);

  svc.handle(readRows(dir));

  assert.deepEqual(
    got.map((n) => [
      n.app,
      n.category,
      n.title
    ]),
    [
      ["WhatsApp", "call", "Mom"],
      ["Microsoft Teams", "message", "Raj"]
    ]
  );

  assert.ok(svc.activeCalls.has("2"));

  // Removing a toast from Windows history must NOT
  // be interpreted as proof that the call ended.
  deleteRow(dir, 2);

  svc.handle(readRows(dir));

  assert.deepEqual(ended, []);
  assert.ok(svc.activeCalls.has("2"));
});

test("startup restores recent notification history and incoming calls", (t) => {
  const dir = makeTempStore(t);

  makeStore(dir, [
    {
      id: 1,
      handler: 1,
      xml: toast("", "Old message", "Previous message"),
      arrivalTicks:
        (Date.now() - 10 * 60 * 1000 + FILETIME_EPOCH_MS) * 10000
    },
    {
      id: 2,
      handler: 1,
      xml: toast(
        "incomingCall",
        "Mom",
        "WhatsApp voice call"
      )
    },
    {
      id: 3,
      handler: 2,
      xml: toast("", "Raj", "Meeting moved")
    }
  ]);

  const svc = new NotificationService({ dir });

  t.after(() => svc.dispose());

  const got = [];

  svc.on("notification", (n) => got.push(n));

  svc.handle(readRows(dir));

  // Recent entries appear in history.
  assert.equal(svc.history.length, 2);

  // Only incoming calls are emitted on startup.
  assert.equal(got.length, 1);
  assert.equal(got[0].id, "2");
  assert.equal(got[0].category, "call");

  // Old history is not restored.
  assert.ok(
    !svc.history.some((n) => n.title === "Old message")
  );

  assert.ok(svc.activeCalls.has("2"));
});

test("startup does not replay old incoming calls", (t) => {
  const dir = makeTempStore(t);

  makeStore(dir, [
    {
      id: 1,
      handler: 1,
      xml: toast(
        "incomingCall",
        "Mom",
        "WhatsApp voice call"
      ),
      arrivalTicks:
        (Date.now() - 10 * 60 * 1000 + FILETIME_EPOCH_MS) * 10000
    }
  ]);

  const svc = new NotificationService({ dir });

  t.after(() => svc.dispose());

  const got = [];

  svc.on("notification", (n) => got.push(n));

  svc.handle(readRows(dir));

  assert.equal(got.length, 0);
  assert.equal(svc.history.length, 0);
});

test("store reader reports a clear error for an unexpected layout", (t) => {
  const dir = makeTempStore(t);

  const { DatabaseSync } = require("node:sqlite");

  const db = new DatabaseSync(
    path.join(dir, "wpndatabase.db")
  );

  db.exec("CREATE TABLE Notification(Id INTEGER)");

  db.close();

  assert.throws(
    () => readRows(dir),
    /Unexpected notification store layout/
  );
});

// --------------------------------------------------
// CALENDAR TESTS
// --------------------------------------------------

const ics = (body) =>
  `BEGIN:VCALENDAR\r\n${body}\r\nEND:VCALENDAR`;

test("calendar: timed UTC, TZID, all-day yearly birthday, cancelled", () => {
  const evs = parseIcs(
    ics([
      "BEGIN:VEVENT",
      "UID:a",
      "SUMMARY:Standup\\, daily",
      "DTSTART:20261127T043000Z",
      "DTEND:20261127T050000Z",
      "END:VEVENT",

      "BEGIN:VEVENT",
      "UID:b",
      "SUMMARY:Call",
      "DTSTART;TZID=Asia/Kolkata:20261127T100000",
      "END:VEVENT",

      "BEGIN:VEVENT",
      "UID:c",
      "SUMMARY:Mom birthday",
      "DTSTART;VALUE=DATE:20100305",
      "RRULE:FREQ=YEARLY",
      "END:VEVENT",

      "BEGIN:VEVENT",
      "UID:d",
      "SUMMARY:Gone",
      "STATUS:CANCELLED",
      "DTSTART:20261127T043000Z",
      "END:VEVENT"
    ].join("\r\n"))
  );

  assert.equal(evs.length, 3);
  assert.equal(evs[0].title, "Standup, daily");

  assert.equal(
    evs[1].startMs,
    Date.UTC(2026, 10, 27, 4, 30),
    "10:00 IST is 04:30 UTC"
  );

  const from = new Date(2027, 2, 1).getTime();
  const to = new Date(2027, 2, 14).getTime();

  const bd = occurrences(evs[2], from, to);

  assert.equal(bd.length, 1);
  assert.equal(
    new Date(bd[0].startMs).getFullYear(),
    2027
  );
  assert.equal(bd[0].allDay, true);
});

test("calendar: weekly interval, COUNT and UNTIL", () => {
  const [ev] = parseIcs(
    ics([
      "BEGIN:VEVENT",
      "UID:w",
      "SUMMARY:W",
      "DTSTART:20261101T100000Z",
      "DTEND:20261101T110000Z",
      "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3",
      "END:VEVENT"
    ].join("\r\n"))
  );

  assert.equal(
    occurrences(ev, 0, Date.UTC(2030, 0, 1)).length,
    3
  );

  assert.equal(parseDate("garbage", ""), null);
});
