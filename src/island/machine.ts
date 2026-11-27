import type { AppNotification, MediaSnapshot } from "../types";

export type IslandState =
  | "IDLE" | "HOVER" | "EXPANDED" | "MUSIC_PLAYING" | "MUSIC_PAUSED"
  | "NOTIFICATION" | "INCOMING_CALL" | "ACTIVE_CALL"
  | "DOWNLOAD_ACTIVE" | "DOWNLOAD_COMPLETE"
  | "VOLUME_ADJUSTMENT" | "BRIGHTNESS_ADJUSTMENT" | "BATTERY_WARNING" | "BATTERY_CHARGING" | "FOCUS_MODE";

export type TransientState = Exclude<
  IslandState,
  "IDLE" | "HOVER" | "EXPANDED" | "MUSIC_PLAYING" | "MUSIC_PAUSED"
>;

/** Higher wins. A call always beats a notification; a download never beats an active call. */
export const PRIORITY: Record<TransientState, number> = {
  INCOMING_CALL: 100,
  ACTIVE_CALL: 90,
  BATTERY_WARNING: 70,
  BATTERY_CHARGING: 65,
  NOTIFICATION: 60,
  DOWNLOAD_COMPLETE: 50,
  DOWNLOAD_ACTIVE: 40,
  VOLUME_ADJUSTMENT: 30,
  BRIGHTNESS_ADJUSTMENT: 30,
  FOCUS_MODE: 20
};

/** While the user has the island expanded, only events at or above this priority may take it over. */
export const EXPANDED_OVERRIDE_PRIORITY = 80;
/** A paused session that is left alone this long lets the island return to idle. */
export const PAUSED_STALE_MS = 45_000;

export type Interaction = "idle" | "hover" | "expanded";
export type Panel = "main" | "settings" | "agenda" | "tools";

export interface Transient {
  id: string;
  state: TransientState;
  /** What to show. Always built from real data: a Windows toast, a calendar event, or a battery reading. */
  card: AppNotification;
}

export interface Ctx {
  interaction: Interaction;
  panel: Panel;
  media: MediaSnapshot | null;
  pausedStale: boolean;
  /** Push order is preserved: for equal priority the most recent one wins. */
  transients: Transient[];
}

export type IslandEvent =
  | { type: "HOVER_ENTER" }
  | { type: "HOVER_LEAVE" }
  | { type: "TOGGLE" }
  | { type: "COLLAPSE" }
  | { type: "PANEL"; panel: Panel }
  | { type: "MEDIA"; media: MediaSnapshot | null }
  | { type: "PAUSED_STALE" }
  | { type: "TRANSIENT_PUSH"; transient: Transient }
  | { type: "TRANSIENT_END"; id: string };

export const initialCtx: Ctx = {
  interaction: "idle",
  panel: "main",
  media: null,
  pausedStale: false,
  transients: []
};

export function reduce(ctx: Ctx, ev: IslandEvent): Ctx {
  switch (ev.type) {
    case "HOVER_ENTER":
      return ctx.interaction === "idle" ? { ...ctx, interaction: "hover" } : ctx;
    case "HOVER_LEAVE":
      return ctx.interaction === "hover" ? { ...ctx, interaction: "idle" } : ctx;
    case "TOGGLE":
      return ctx.interaction === "expanded"
        ? { ...ctx, interaction: "idle", panel: "main" }
        : { ...ctx, interaction: "expanded", panel: "main" };
    case "COLLAPSE":
      return ctx.interaction === "idle" && ctx.panel === "main" ? ctx : { ...ctx, interaction: "idle", panel: "main" };
    case "PANEL":
      return ctx.interaction === "expanded" ? { ...ctx, panel: ev.panel } : ctx;
    case "MEDIA": {
      const media = ev.media && ev.media.status !== "stopped" ? ev.media : null;
      // Staleness survives updates of the same paused track (the helper re-syncs every few seconds);
      // a new track or a resumed session clears it.
      const pausedStale =
        media !== null && media.status === "paused" && ctx.pausedStale && ctx.media?.trackKey === media.trackKey;
      return { ...ctx, media, pausedStale };
    }
    case "PAUSED_STALE":
      return ctx.media?.status === "paused" ? { ...ctx, pausedStale: true } : ctx;
    case "TRANSIENT_PUSH": {
      const rest = ctx.transients.filter((t) => t.id !== ev.transient.id);
      return { ...ctx, transients: [...rest, ev.transient] };
    }
    case "TRANSIENT_END":
      return { ...ctx, transients: ctx.transients.filter((t) => t.id !== ev.id) };
  }
}

export type LayoutKey =
  | "idle" | "idle-hover"
  | "music" | "music-hover"
  | "paused" | "paused-hover"
  | "expanded-media" | "expanded-empty" | "settings" | "agenda" | "tools"
  | "notification" | "call" | "charging";

export interface View {
  state: IslandState;
  layout: LayoutKey;
  /** The winning temporary event, if any, and how many others of the same kind are waiting behind it. */
  transient?: Transient;
  stacked?: number;
}

function topTransient(list: Transient[]): Transient | null {
  let best: Transient | null = null;
  for (const t of list) {
    if (!best || PRIORITY[t.state] >= PRIORITY[best.state]) best = t;
  }
  return best;
}

/** The single source of truth for what the island shows. Exactly one state at a time. */
export function derive(ctx: Ctx): View {
  const top = topTransient(ctx.transients);
  if (top) {
    const blocked = ctx.interaction === "expanded" && PRIORITY[top.state] < EXPANDED_OVERRIDE_PRIORITY;
    if (!blocked) {
      const call = top.state === "INCOMING_CALL" || top.state === "ACTIVE_CALL";
      const stacked = ctx.transients.filter((t) => t !== top && t.state === top.state).length;
      return { state: top.state, layout: top.state === "BATTERY_CHARGING" ? "charging" : call ? "call" : "notification", transient: top, stacked };
    }
  }
  const hover = ctx.interaction === "hover";
  if (ctx.interaction === "expanded") {
    if (ctx.panel === "settings") return { state: "EXPANDED", layout: "settings" };
    if (ctx.panel === "agenda") return { state: "EXPANDED", layout: "agenda" };
    if (ctx.panel === "tools") return { state: "EXPANDED", layout: "tools" };
    return { state: "EXPANDED", layout: ctx.media ? "expanded-media" : "expanded-empty" };
  }
  if (ctx.media && !(ctx.media.status === "paused" && ctx.pausedStale)) {
    if (ctx.media.status === "playing") return { state: "MUSIC_PLAYING", layout: hover ? "music-hover" : "music" };
    return { state: "MUSIC_PAUSED", layout: hover ? "paused-hover" : "paused" };
  }
  return hover ? { state: "HOVER", layout: "idle-hover" } : { state: "IDLE", layout: "idle" };
}
