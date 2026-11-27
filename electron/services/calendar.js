"use strict";
const { EventEmitter } = require("node:events");

const unfold = (t) => t.replace(/\r?\n[ \t]/g, "");
const unescapeText = (s) => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

function tzOffsetMs(utcMs, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).formatToParts(new Date(utcMs));
  const g = (t) => Number(parts.find((p) => p.type === t).value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(utcMs / 1000) * 1000;
}

function zonedToUtc(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  let utc = guess - tzOffsetMs(guess, tz);
  utc = guess - tzOffsetMs(utc, tz);
  return utc;
}

/** Parses one DTSTART/DTEND style value. Returns {ms, allDay}. */
function parseDate(value, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (m[4] === undefined) return { ms: new Date(y, mo - 1, d).getTime(), allDay: true };
  const [h, mi, s] = [Number(m[4]), Number(m[5]), Number(m[6])];
  if (m[7]) return { ms: Date.UTC(y, mo - 1, d, h, mi, s), allDay: false };
  const tz = /TZID=([^;:]+)/i.exec(params)?.[1];
  if (tz) {
    try { return { ms: zonedToUtc(y, mo, d, h, mi, s, tz.replace(/"/g, "")), allDay: false }; } catch { /* unknown zone: treat as local */ }
  }
  return { ms: new Date(y, mo - 1, d, h, mi, s).getTime(), allDay: false };
}

function parseIcs(text) {
  const events = [];
  const blocks = unfold(text).split(/BEGIN:VEVENT/i).slice(1);
  for (const raw of blocks) {
    const body = raw.split(/END:VEVENT/i)[0];
    const props = {};
    for (const line of body.split(/\r?\n/)) {
      const i = line.indexOf(":");
      if (i < 1) continue;
      const [name, ...rest] = line.slice(0, i).split(";");
      const key = name.toUpperCase();
      if (!(key in props)) props[key] = { value: line.slice(i + 1), params: rest.join(";") };
    }
    if (!props.DTSTART || /CANCELLED/i.test(props.STATUS?.value || "")) continue;
    const start = parseDate(props.DTSTART.value, props.DTSTART.params);
    if (!start) continue;
    const end = props.DTEND ? parseDate(props.DTEND.value, props.DTEND.params) : null;
    events.push({
      uid: props.UID?.value || `${props.SUMMARY?.value}-${start.ms}`,
      title: unescapeText(props.SUMMARY?.value || "Untitled"),
      location: unescapeText(props.LOCATION?.value || ""),
      startMs: start.ms,
      endMs: end ? end.ms : start.allDay ? start.ms + 86400000 : start.ms + 3600000,
      allDay: start.allDay,
      rrule: props.RRULE ? Object.fromEntries(props.RRULE.value.split(";").map((p) => p.split("="))) : null
    });
  }
  return events;
}

/** Occurrences overlapping [fromMs, toMs]. Supports simple DAILY/WEEKLY/MONTHLY/YEARLY rules with INTERVAL, COUNT, UNTIL. */
function occurrences(ev, fromMs, toMs) {
  const dur = ev.endMs - ev.startMs;
  const out = [];
  const push = (start) => {
    if (start + dur >= fromMs && start <= toMs) out.push({ id: `${ev.uid}@${start}`, title: ev.title, location: ev.location, startMs: start, endMs: start + dur, allDay: ev.allDay });
  };
  if (!ev.rrule || !ev.rrule.FREQ) {
    push(ev.startMs);
    return out;
  }
  const interval = Math.max(1, Number(ev.rrule.INTERVAL) || 1);
  const until = ev.rrule.UNTIL ? parseDate(ev.rrule.UNTIL, "")?.ms ?? Infinity : Infinity;
  const count = Number(ev.rrule.COUNT) || Infinity;
  const base = new Date(ev.startMs);
  for (let n = 0; n < Math.min(count, 4000); n++) {
    const d = new Date(base);
    const k = n * interval;
    switch (ev.rrule.FREQ) {
      case "DAILY": d.setDate(base.getDate() + k); break;
      case "WEEKLY": d.setDate(base.getDate() + 7 * k); break;
      case "MONTHLY": d.setMonth(base.getMonth() + k); break;
      case "YEARLY": d.setFullYear(base.getFullYear() + k); break;
      default: return out;
    }
    const s = d.getTime();
    if (s > until || s > toMs) break;
    push(s);
  }
  return out;
}

const HORIZON_MS = 14 * 86400000;
const LEAD_MS = 15 * 60000;

/** Fetches a calendar (ICS) link, keeps an agenda for the next 14 days, and emits alerts. No polling loops: one refresh timer, one alert timer. */
class CalendarService extends EventEmitter {
  constructor({ log = () => {}, fetchText } = {}) {
    super();
    this.log = log;
    this.fetchText = fetchText;
    this.url = "";
    this.events = [];
    this.agenda = [];
    this.alerted = new Set();
    this.refreshTimer = null;
    this.alertTimer = null;
    this.status = { ok: true, reason: "" };
  }

  setUrl(url) {
    if (url === this.url) return;
    this.url = url;
    this.events = [];
    this.alerted.clear();
    this.refresh();
  }

  async refresh() {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.refresh(), 30 * 60000);
    if (!this.url) {
      this.events = [];
      this.status = { ok: true, reason: "" };
      return this.rebuild();
    }
    try {
      const text = await this.fetchText(this.url);
      this.events = parseIcs(text);
      this.status = { ok: true, reason: "" };
      this.log(`calendar: ${this.events.length} events`);
    } catch (err) {
      this.status = { ok: false, reason: err.message };
      this.log(`calendar failed: ${err.message}`);
    }
    this.rebuild();
  }

  rebuild(now = Date.now()) {
    const all = this.events.flatMap((e) => occurrences(e, now, now + HORIZON_MS));
    this.agenda = all.filter((o) => o.endMs >= now).sort((a, b) => a.startMs - b.startMs).slice(0, 12);
    this.emit("update", { events: this.agenda, status: this.status });
    this.scheduleAlert(now);
  }

  /** Alert time: 15 min before timed events, 09:00 on the day for all-day events (birthdays, holidays). */
  alertTimeFor(o) {
    if (o.allDay) return o.startMs + 9 * 3600000;
    return o.startMs - LEAD_MS;
  }

  scheduleAlert(now = Date.now()) {
    clearTimeout(this.alertTimer);
    const due = this.agenda.filter((o) => !this.alerted.has(o.id) && this.alertTimeFor(o) <= now && o.endMs > now);
    for (const o of due) {
      this.alerted.add(o.id);
      this.emit("alert", o);
    }
    const next = this.agenda.filter((o) => !this.alerted.has(o.id)).map((o) => this.alertTimeFor(o)).filter((t) => t > now).sort((a, b) => a - b)[0];
    if (next !== undefined) {
      this.alertTimer = setTimeout(() => this.scheduleAlert(), Math.min(next - now + 250, 2 ** 31 - 1));
    }
  }

  dispose() {
    clearTimeout(this.refreshTimer);
    clearTimeout(this.alertTimer);
    this.removeAllListeners();
  }
}

module.exports = { CalendarService, parseIcs, occurrences, parseDate };
