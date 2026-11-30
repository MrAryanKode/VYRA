
export type PlaybackStatus = "playing" | "paused" | "stopped";

/** Real data from Windows Global System Media Transport Controls. Nothing here is invented. */
export interface MediaSnapshot {
  app: string;
  title: string;
  artist: string;
  album: string;
  status: PlaybackStatus;
  /** Position at `receivedAt`, already corrected by the helper for elapsed time. 0 when the app does not report it. */
  positionMs: number;
  /** 0 when the source app does not report a duration (common in browsers). */
  durationMs: number;
  receivedAt: number;
  trackKey: string;
  canPrev: boolean;
  canNext: boolean;
  canToggle: boolean;
  /** data: URL of the artwork the app supplied, or null when none was supplied. */
  thumb: string | null;
}

export type UpdateStatus =
  | { status: "checking" }
  | { status: "available"; version: string }
  | { status: "latest"; version: string }
  | { status: "error"; message: string };

export type MediaMessage =
  | { type: "none" }
  | { type: "unavailable"; reason: string }
  | (Omit<MediaSnapshot, "thumb" | "receivedAt"> & {
      type: "session";
      thumb?: string | null;
    });

export type MediaCommand = "toggle" | "play" | "pause" | "next" | "prev";

export type ThemeMode = "auto" | "manual";
export type AccentPreset =
  | "arctic"
  | "violet"
  | "emerald"
  | "amber"
  | "rose"
  | "graphite";

export type NotifCategory =
  | "message"
  | "email"
  | "call"
  | "reminder"
  | "system";

/** A real Windows toast (or a calendar/battery card built from real data). */
export interface AppNotification {
  id: string;
  app: string;
  title: string;
  body: string;
  category: NotifCategory;
  arrivedAt: number;
  iconDataUrl?: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  location: string;
  startMs: number;
  endMs: number;
  allDay: boolean;
}

export interface CalendarState {
  events: CalendarEvent[];
  status: { ok: boolean; reason: string };
}

export interface Settings {
  glass: number;
  themeMode: ThemeMode;
  manualAccent: AccentPreset;
  startWithWindows: boolean;
  shortcut: string;
  dnd: boolean;
  hideContent: boolean;
  calendarUrl: string;
}

export type SystemAction =
  | "volumeUp"
  | "volumeDown"
  | "brightnessUp"
  | "brightnessDown"
  | "openSettings"
  | "changeWallpaper"
  | "openExplorer"
  | "openCalculator"
  | "openSnippingTool";

export interface SystemSnapshot {
  brightness: number | null;
}

export interface PowerStatus {
  percent: number;
  charging: boolean;
  pluggedIn: boolean;
  changed?: boolean;
  timestamp?: number;
}

export interface VyraApi {
  checkForUpdates(): Promise<unknown>;
  onUpdateStatus(cb: (status: UpdateStatus) => void): () => void;

  getSettings(): Promise<Settings>;
  setSettings(patch: Partial<Settings>): Promise<Settings>;

  mediaCommand(cmd: MediaCommand): Promise<void>;
  /** Seek to a position in the current track, in milliseconds. */
  seekMedia(positionMs: number): Promise<boolean>;

  getWallpaper(): Promise<string | null>;
  getMedia(): Promise<MediaMessage | null>;

  getNotifications(): Promise<AppNotification[]>;
  getCalendar(): Promise<CalendarState | null>;

  openApp(id: string): Promise<void>;
  systemAction(
    action: SystemAction
  ): Promise<{ ok: boolean; message?: string }>;

  getSystemSnapshot(): Promise<SystemSnapshot>;
  getPowerStatus(): Promise<PowerStatus | null>;
  onPower(cb: (p: PowerStatus) => void): () => void;

  setFocusable(focusable: boolean): void;
  onNotification(cb: (n: AppNotification) => void): () => void;

  onNotificationIcon(
    cb: (data: { id: string; iconDataUrl: string }) => void
  ): () => void;

  onNotificationEnd(cb: (id: string) => void): () => void;
  onNotifStatus(cb: (s: { ok: boolean; reason?: string }) => void): () => void;

  onCalendar(cb: (s: CalendarState) => void): () => void;
  onCalendarAlert(cb: (e: CalendarEvent) => void): () => void;

  setInteractive(interactive: boolean): void;
  onMedia(cb: (m: MediaMessage) => void): () => void;
  onWallpaper(cb: (dataUrl: string | null) => void): () => void;
  onToggle(cb: () => void): () => void;
}
