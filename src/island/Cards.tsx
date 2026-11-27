import { useState } from "react";
import type { AppNotification, CalendarEvent, CalendarState, NotifCategory, Settings } from "../types";
import type { BatteryInfo } from "../system/useBattery";
import { Back, Bolt, Cal, Chat, Mail, Phone } from "../icons";

const hue = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

const ICONS: Record<NotifCategory, typeof Chat> = { message: Chat, email: Mail, call: Phone, reminder: Cal, system: Bolt };

/** App badge. Uses the category glyph plus a colour derived from the app name; no logos are invented. */
export function AppChip({ app, category, size = 42 }: { app: string; category: NotifCategory; size?: number }) {
  const Icon = ICONS[category];
  const h = hue(app);
  return (
    <div className={`chip ${category}`} style={{ width: size, height: size, background: `linear-gradient(145deg, hsl(${h} 62% 46%), hsl(${(h + 40) % 360} 58% 32%))` }}>
      <Icon width={size * 0.5} height={size * 0.5} />
    </div>
  );
}

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function ago(ms: number, now = Date.now()): string {
  const m = Math.round((now - ms) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h` : `${Math.round(h / 24)} d`;
}

export function when(e: CalendarEvent, now = new Date()): string {
  const d = new Date(e.startMs);
  const dayDiff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  const day = dayDiff <= 0 ? "Today" : dayDiff === 1 ? "Tomorrow" : d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
  return e.allDay ? day : `${day} ${time(e.startMs)}`;
}

interface CardProps { card: AppNotification; stacked: number; hide: boolean; canOpen: boolean; onOpen: () => void; onDismiss: () => void }

const shown = (c: AppNotification, hide: boolean) => (hide && (c.category === "message" || c.category === "email") ? "Content hidden" : c.body);

export function NotificationView({ card, stacked, hide, canOpen, onOpen, onDismiss }: CardProps) {
  return (
    <div className="notif" onClick={onDismiss}>
      <AppChip app={card.app} category={card.category} />
      <div className="ncol">
        <div className="nmeta">
          <span>{card.app}</span>
          <span className="mono">{time(card.arrivedAt)}</span>
          {stacked > 0 && <b className="badge">+{stacked}</b>}
        </div>
        <div className="ntitle">{card.title}</div>
        {card.body ? <div className="nbody">{shown(card, hide)}</div> : null}
      </div>
      {canOpen && (
        <button className="pillbtn" onClick={(e) => { e.stopPropagation(); onOpen(); }}>Open</button>
      )}
    </div>
  );
}

export function CallView({ card, canOpen, onOpen, onDismiss }: Omit<CardProps, "stacked" | "hide">) {
  return (
    <div className="call">
      <div className="ring"><AppChip app={card.app} category="call" size={50} /></div>
      <div className="ncol">
        <div className="nmeta"><span>Incoming call</span><span>{card.app}</span></div>
        <div className="ntitle big">{card.title}</div>
        <div className="nbody">Answer or decline in {card.app}. Windows does not let other apps control it.</div>
      </div>
      <div className="stack">
        {canOpen && <button className="pillbtn" onClick={onOpen}>Open</button>}
        <button className="pillbtn ghost" onClick={onDismiss}>Dismiss</button>
      </div>
    </div>
  );
}

interface AgendaProps {
  calendar: CalendarState | null;
  history: AppNotification[];
  battery: BatteryInfo | null;
  hasCalendar: boolean;
  issue: string | null;
  dnd: boolean;
  hideContent: boolean;
  onBack: () => void;
  onToggleDnd: () => void;
}

export function AgendaView({ calendar, history, battery, hasCalendar, issue, dnd, hideContent, onBack, onToggleDnd }: AgendaProps) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => new Date().toDateString());
  const year = month.getFullYear(), mo = month.getMonth();
  const first = new Date(year, mo, 1);
  const offset = first.getDay();
  const days = new Date(year, mo + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => {
    const day = i - offset + 1;
    return day > 0 && day <= days ? new Date(year, mo, day) : null;
  });
  const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const events = calendar?.events ?? [];
  const selectedDate = new Date(selected);
  const selectedEvents = events.filter(e => sameDay(new Date(e.startMs), selectedDate));
  const eventDays = new Set(events.map(e => new Date(e.startMs).toDateString()));
  return (
    <div className="agenda">
      <div className="set-head">
        <button className="icon-btn" onClick={onBack} aria-label="Back"><Back width={16} height={16} /></button>
        <span>Calendar</span><div className="grow" />
        {battery && <span className="mono battery">{battery.charging ? "charging " : ""}{battery.percent}%</span>}
        <button className={`switch small ${dnd ? "on" : ""}`} role="switch" aria-checked={dnd} aria-label="Do not disturb" title="Do not disturb" onClick={onToggleDnd}><i /></button>
      </div>
      <div className="calendar-month">
        <button className="icon-btn month-nav" onClick={() => setMonth(new Date(year, mo - 1, 1))} aria-label="Previous month">‹</button>
        <b>{month.toLocaleDateString([], { month: "long", year: "numeric" })}</b>
        <button className="icon-btn month-nav" onClick={() => setMonth(new Date(year, mo + 1, 1))} aria-label="Next month">›</button>
        <button className="month-today" onClick={() => { const n = new Date(); setMonth(new Date(n.getFullYear(), n.getMonth(), 1)); setSelected(n.toDateString()); }}>Today</button>
      </div>
      <div className="calendar-grid">
        {["S","M","T","W","T","F","S"].map((d,i) => <span className="weekday" key={i}>{d}</span>)}
        {cells.map((d,i) => d ? <button key={i} className={`calendar-day ${sameDay(d,new Date()) ? "today" : ""} ${d.toDateString() === selected ? "selected" : ""} ${eventDays.has(d.toDateString()) ? "has-event" : ""}`} onClick={() => setSelected(d.toDateString())}>
          {d.getDate()}{eventDays.has(d.toDateString()) && <i />}
        </button> : <span key={i} />)}
      </div>
      <div className="calendar-agenda">
        <div className="sec">{selectedDate.toLocaleDateString([], { weekday:"long", month:"short", day:"numeric" })}</div>
        {selectedEvents.length ? selectedEvents.slice(0,2).map(e => <div className="line" key={e.id}><span className="mono when">{when(e)}</span><span className="lt">{e.title}</span></div>)
          : <div className="hintline">{!hasCalendar ? "Connect an iCal calendar in Settings to show your events." : calendar && !calendar.status.ok ? calendar.status.reason : "No events for this day."}</div>}
      </div>
      <div className="calendar-foot">{history.length ? `${history.length} recent notification${history.length===1?"":"s"}` : (issue ?? "Notifications will appear here.")}</div>
    </div>
  );
}

export function CalendarInput({ settings, onChange, status }: { settings: Settings; onChange: (p: Partial<Settings>) => void; status?: string }) {
  const [text, setText] = useState(settings.calendarUrl);
  const commit = () => { if (text.trim() !== settings.calendarUrl) onChange({ calendarUrl: text.trim() }); };
  return (
    <>
      <label className="row">
        <span>Calendar link</span>
        <input className="text" type="text" spellCheck={false} placeholder="Secret iCal address (https://...)" value={text}
          onFocus={() => window.vyra.setFocusable(true)}
          onBlur={() => { window.vyra.setFocusable(false); commit(); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          onChange={(e) => setText(e.target.value)} />
      </label>
      {status ? <div className="hintline small">{status}</div> : null}
    </>
  );
}


/** Apple-inspired power connection confirmation, driven by the real Windows battery state. */
export function ChargingView({ card }: { card: AppNotification }) {
  const percent = Number((card.body.match(/(\\d{1,3})%/) || [])[1] || 0);
  return (
    <div className="charging-card" role="status" aria-live="polite">
      <div className="charge-orb"><span className="charge-bolt">ϟ</span><i /></div>
      <div className="charge-copy">
        <div className="charge-eyebrow">POWER CONNECTED</div>
        <div className="charge-title">{card.title || "Charging"}</div>
        <div className="charge-sub">{percent ? `${percent}% battery` : card.body}</div>
        <div className="charge-track"><i style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} /></div>
      </div>
      <div className="charge-percent">{percent}%</div>
    </div>
  );
}
