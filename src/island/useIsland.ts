import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type Dispatch } from "react";
import type { AppNotification, CalendarEvent, CalendarState, MediaMessage, MediaSnapshot, Settings } from "../types";
import { useBattery, type BatteryEvent, type BatteryInfo } from "../system/useBattery";
import { derive, initialCtx, PAUSED_STALE_MS, reduce, type IslandEvent, type TransientState } from "./machine";

const LEAVE_COLLAPSED_MS = 140;
const LEAVE_EXPANDED_MS = 900;
const CALL_MAX_MS = 90_000;

const stateFor = (c: AppNotification): TransientState =>
  c.category === "call" ? "INCOMING_CALL" : c.app === "Battery" ? "BATTERY_WARNING" : "NOTIFICATION";

const durationFor = (c: AppNotification) =>
  c.category === "call" ? CALL_MAX_MS : c.app === "Battery" ? (c.title === "Charging" ? 6500 : 5000) : 5200 + Math.min(3200, c.body.length * 28);

const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export interface IslandApi {
  view: ReturnType<typeof derive>;
  media: MediaSnapshot | null;
  unavailable: string | null;
  history: AppNotification[];
  calendar: CalendarState | null;
  battery: BatteryInfo | null;
  notifIssue: string | null;
  dispatch: Dispatch<IslandEvent>;
  dismiss: (id: string) => void;
  interaction: string;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

/** Owns the state machine, every real data feed and every timer that feeds it. All of it is cleaned up on unmount. */
export function useIsland(settings: Settings | null): IslandApi {
  const [ctx, dispatch] = useReducer(reduce, initialCtx);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [history, setHistory] = useState<AppNotification[]>([]);
  const [calendar, setCalendar] = useState<CalendarState | null>(null);
  const [notifIssue, setNotifIssue] = useState<string | null>(null);
  const thumb = useRef<{ key: string; url: string | null }>({ key: "", url: null });
  const leaveTimer = useRef<number | undefined>(undefined);
  const timers = useRef(new Map<string, number>());
  const expanded = useRef(false);
  const settingsRef = useRef(settings);
  const ctxRef = useRef(ctx);
  expanded.current = ctx.interaction === "expanded";
  settingsRef.current = settings;
  ctxRef.current = ctx;

  const dismiss = useCallback((id: string) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    dispatch({ type: "TRANSIENT_END", id });
  }, []);

  /** Shows a card on the island unless Do Not Disturb is on (calls always get through). */
  const show = useCallback((card: AppNotification) => {
    if (settingsRef.current?.dnd && card.category !== "call" && card.app !== "Battery") return;
    window.clearTimeout(timers.current.get(card.id));
    dispatch({ type: "TRANSIENT_PUSH", transient: { id: card.id, state: stateFor(card), card } });
    timers.current.set(card.id, window.setTimeout(() => dismiss(card.id), durationFor(card)));
  }, [dismiss]);

  useEffect(() => {
    const handleMedia = (m: MediaMessage | null) => {
      if (!m) return;
      if (m.type === "unavailable") return setUnavailable(m.reason);
      setUnavailable(null);
      if (m.type === "none") return dispatch({ type: "MEDIA", media: null });
      if (m.thumb !== undefined) thumb.current = { key: m.trackKey, url: m.thumb };
      const { type: _t, thumb: _th, ...rest } = m;
      dispatch({
        type: "MEDIA",
        media: { ...rest, receivedAt: Date.now(), thumb: thumb.current.key === m.trackKey ? thumb.current.url : null }
      });
    };
    const offs = [
      window.vyra.onMedia(handleMedia),
      window.vyra.onToggle(() => dispatch({ type: "TOGGLE" })),
      window.vyra.onNotification((n) => {
        setHistory((items) => [n, ...items.filter((item) => item.id !== n.id)].slice(0, 30));
        show(n);
      }),
      // App icons are resolved asynchronously by the main process.
      // Update both history and an active toast without restarting its timer.
      window.vyra.onNotificationIcon(({ id, iconDataUrl }) => {
        if (!iconDataUrl) return;
        setHistory((items) =>
          items.map((item) => item.id === id ? { ...item, iconDataUrl } : item)
        );
        const active = ctxRef.current.transients.find((item) => item.id === id);
        if (active) {
          dispatch({
            type: "TRANSIENT_PUSH",
            transient: {
              ...active,
              card: { ...active.card, iconDataUrl }
            }
          });
        }
      }),
      window.vyra.onNotificationEnd((id) => dismiss(id)),
      window.vyra.onNotifStatus((s) => setNotifIssue(s.ok ? null : s.reason ?? "Notification access is unavailable.")),
      window.vyra.onCalendar(setCalendar),
      window.vyra.onCalendarAlert((e: CalendarEvent) =>
        show({
          id: `cal:${e.id}`, app: "Calendar", category: "reminder", arrivedAt: Date.now(),
          title: e.title,
          body: e.allDay ? "Today" : `${fmtTime(e.startMs)}${e.location ? ` at ${e.location}` : ""}`
        })
      )
    ];
    // Pick up state that arrived before this window finished loading.
    window.vyra.getMedia().then(handleMedia).catch(() => {});
    window.vyra.getNotifications().then((items) => {
      setHistory((current) => {
        const merged = new Map<string, AppNotification>();
        for (const item of [...current, ...items]) merged.set(item.id, { ...merged.get(item.id), ...item });
        return Array.from(merged.values())
          .sort((a, b) => b.arrivedAt - a.arrivedAt)
          .slice(0, 30);
      });
    }).catch(() => {});
    window.vyra.getCalendar().then((c) => c && setCalendar(c)).catch(() => {});
    const pending = timers.current;
    return () => {
      offs.forEach((off) => off());
      pending.forEach((t) => window.clearTimeout(t));
      pending.clear();
      window.clearTimeout(leaveTimer.current);
    };
  }, [show, dismiss]);

  const battery = useBattery((e: BatteryEvent, info) => {
    const copy: Record<BatteryEvent, [string, string]> = {
      low: ["Battery low", `${info.percent}% remaining. Plug in your charger.`],
      critical: ["Battery critically low", `${info.percent}% remaining. Save your work.`],
      charging: ["Charging", `${info.percent}% and charging`],
      unplugged: ["On battery", `${info.percent}% remaining`]
    };
    show({ id: "battery", app: "Battery", category: "system", arrivedAt: Date.now(), title: copy[e][0], body: copy[e][1] });
  });

  // A paused session that nobody touches lets the island go quiet.
  useEffect(() => {
    if (ctx.media?.status !== "paused" || ctx.pausedStale) return;
    const t = window.setTimeout(() => dispatch({ type: "PAUSED_STALE" }), PAUSED_STALE_MS);
    return () => window.clearTimeout(t);
  }, [ctx.media, ctx.pausedStale]);

  const onPointerEnter = useCallback(() => {
    window.clearTimeout(leaveTimer.current);
    window.vyra.setInteractive(true);
    dispatch({ type: "HOVER_ENTER" });
  }, []);

  const onPointerLeave = useCallback(() => {
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(
      () => {
        dispatch({ type: expanded.current ? "COLLAPSE" : "HOVER_LEAVE" });
        window.vyra.setInteractive(false);
      },
      expanded.current ? LEAVE_EXPANDED_MS : LEAVE_COLLAPSED_MS
    );
  }, []);

  const view = useMemo(() => derive(ctx), [ctx]);
  return {
    view, media: ctx.media, unavailable, history, calendar, battery, notifIssue,
    dispatch, dismiss, interaction: ctx.interaction, onPointerEnter, onPointerLeave
  };
}
