"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseToast, appName, categorize } = require("../electron/services/toast");
const { NotificationService, readRows, toNotification } = require("../electron/services/notifications");
const { parseIcs, occurrences, parseDate } = require("../electron/services/calendar");

const toast = (scenario, a, b) =>
  `<toast${scenario ? ` scenario="${scenario}"` : ""}><visual><binding template="ToastGeneric"><text>${a}</text><text>${b}</text></binding></visual></toast>`;

test("toast parsing decodes entities and splits title/body", () => {
  const t = parseToast(toast("", "Aryan &amp; Co", "See you at 5 &#x1F44D;"));
  assert.equal(t.title, "Aryan & Co");
  assert.equal(t.body, "See you at 5 \u{1F44D}");
});

test("app names and categories", () => {
  assert.equal(appName("5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App"), "WhatsApp");
  assert.equal(appName("MSTeams_8wekyb3d8bbwe!MSTeams"), "Microsoft Teams");
  assert.equal(categorize("WhatsApp", "", "Mom", "Incoming voice call"), "call");
  assert.equal(categorize("WhatsApp", "", "Mom", "Missed voice call"), "message");
  assert.equal(categorize("Microsoft Teams", "incomingcall", "Raj", ""), "call");
  assert.equal(categorize("Outlook", "", "Boss", "Re: plan"), "email");
  assert.equal(categorize("Windows", "", "Battery", "low"), "system");
  assert.equal(categorize("Chrome", "reminder", "Standup", "now"), "reminder");
});

function makeStore(dir, rows) {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(path.join(dir, "wpndatabase.db"));
  db.exec(`CREATE TABLE NotificationHandler(RecordId INTEGER PRIMARY KEY, PrimaryId TEXT);
           CREATE TABLE Notification(Id INTEGER PRIMARY KEY, HandlerId INTEGER, Type TEXT, Payload BLOB, ArrivalTime INTEGER);`);
  db.exec(`INSERT INTO NotificationHandler VALUES (1,'5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App'),(2,'MSTeams_8wekyb3d8bbwe!MSTeams')`);
  const ins = db.prepare("INSERT INTO Notification VALUES (?,?,?,?,?)");
  for (const r of rows) ins.run(r.id, r.handler, "toast", Buffer.from(r.xml), (Date.now() + 11644473600000) * 10000);
  db.close();
}

test("store reader: baseline ignores history, new toasts and call end are detected", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vyra-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  makeStore(dir, [{ id: 1, handler: 1, xml: toast("", "Old", "history") }]);
  const svc = new NotificationService({ dir });
  const got = [], ended = [];
  svc.on("notification", (n) => got.push(n));
  svc.on("end", (id) => ended.push(id));
  svc.handle(readRows(dir)); // baseline
  assert.equal(got.length, 0);

  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(path.join(dir, "wpndatabase.db"));
  const arr = (Date.now() + 11644473600000) * 10000;
  const ins = db.prepare("INSERT INTO Notification VALUES (?,?,?,?,?)");
  ins.run(2, 1, "toast", Buffer.from(toast("incomingCall", "Mom", "WhatsApp voice call")), arr);
  ins.run(3, 2, "toast", Buffer.from(toast("", "Raj", "Meeting moved")), arr);
  ins.run(4, 2, "toast", Buffer.from(toast("", "Raj", "Meeting moved")), arr); // duplicate
  db.close();
  svc.handle(readRows(dir));
  assert.deepEqual(got.map((n) => [n.app, n.category, n.title]), [["WhatsApp", "call", "Mom"], ["Microsoft Teams", "message", "Raj"]]);

  const db2 = new DatabaseSync(path.join(dir, "wpndatabase.db"));
  db2.exec("DELETE FROM Notification WHERE Id = 2");
  db2.close();
  svc.handle(readRows(dir));
  assert.deepEqual(ended, ["2"]);
});

test("store reader reports a clear error for an unexpected layout", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vyra-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(path.join(dir, "wpndatabase.db"));
  db.exec("CREATE TABLE Notification(Id INTEGER)");
  db.close();
  assert.throws(() => readRows(dir), /Unexpected notification store layout/);
});

const ics = (body) => `BEGIN:VCALENDAR\r\n${body}\r\nEND:VCALENDAR`;

test("calendar: timed UTC, TZID, all-day yearly birthday, cancelled", () => {
  const evs = parseIcs(ics([
    "BEGIN:VEVENT", "UID:a", "SUMMARY:Standup\\, daily", "DTSTART:20261127T043000Z", "DTEND:20261127T050000Z", "END:VEVENT",
    "BEGIN:VEVENT", "UID:b", "SUMMARY:Call", "DTSTART;TZID=Asia/Kolkata:20261127T100000", "END:VEVENT",
    "BEGIN:VEVENT", "UID:c", "SUMMARY:Mom birthday", "DTSTART;VALUE=DATE:20100305", "RRULE:FREQ=YEARLY", "END:VEVENT",
    "BEGIN:VEVENT", "UID:d", "SUMMARY:Gone", "STATUS:CANCELLED", "DTSTART:20261127T043000Z", "END:VEVENT"
  ].join("\r\n")));
  assert.equal(evs.length, 3);
  assert.equal(evs[0].title, "Standup, daily");
  assert.equal(evs[1].startMs, Date.UTC(2026, 10, 27, 4, 30), "10:00 IST is 04:30 UTC");
  const from = new Date(2027, 2, 1).getTime(), to = new Date(2027, 2, 14).getTime();
  const bd = occurrences(evs[2], from, to);
  assert.equal(bd.length, 1);
  assert.equal(new Date(bd[0].startMs).getFullYear(), 2027);
  assert.equal(bd[0].allDay, true);
});

test("calendar: weekly interval, COUNT and UNTIL", () => {
  const [ev] = parseIcs(ics(["BEGIN:VEVENT", "UID:w", "SUMMARY:W", "DTSTART:20261101T100000Z", "DTEND:20261101T110000Z", "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3", "END:VEVENT"].join("\r\n")));
  assert.equal(occurrences(ev, 0, Date.UTC(2030, 0, 1)).length, 3);
  assert.equal(parseDate("garbage", ""), null);
});
