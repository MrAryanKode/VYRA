
import { useEffect, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useMotionValue } from "framer-motion";
import type { AccentPreset, MediaSnapshot, Settings } from "../types";
import { Back, Cal, Chevron, Gear, Next, Note, Pause, Play, Prev } from "../icons";
import { CalendarInput } from "./Cards";
import { PRESET_HUES, paletteFromPreset } from "../theme/palette";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function friendlyApp(aumid: string): string {
  const afterBang = aumid.includes("!") ? aumid.split("!").pop()! : aumid;
  const name = afterBang.replace(/\.exe$/i, "").replace(/_.*$/, "").split(".").pop() || aumid;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Playback-state indicator. It reflects play/pause from Windows; it is not an audio analyser. */
function Bars({ playing }: { playing: boolean }) {
  return (
    <span className={`bars ${playing ? "on" : ""}`} aria-hidden>
      <i /><i /><i /><i />
    </span>
  );
}

function Art({ snap, size, radius }: { snap: MediaSnapshot; size: number; radius: number }) {
  return (
    <div className="art" style={{ width: size, height: size, borderRadius: radius }}>
      <AnimatePresence initial={false}>
        {snap.thumb ? (
          <motion.img
            key={snap.trackKey}
            src={snap.thumb}
            alt=""
            draggable={false}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : (
          <motion.div
            key={"n" + snap.trackKey}
            className="art-empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Note width={size * 0.42} height={size * 0.42} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function IdleView() {
  return <div className="idle-dot" />;
}

export function MusicCompact({ snap }: { snap: MediaSnapshot }) {
  return (
    <div className="compact">
      <Art snap={snap} size={26} radius={9} />
      <Bars playing={snap.status === "playing"} />
    </div>
  );
}

/* Premium media progress with optimistic seeking and live Windows reconciliation. */
function Progress({
  snap,
  onSeek
}: {
  snap: MediaSnapshot;
  onSeek: (positionMs: number) => void;
}) {
  const x = useMotionValue(0);
  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const [optimisticSeek, setOptimisticSeek] = useState<{
    positionMs: number;
    issuedAt: number;
  } | null>(null);
  const pendingPosition = useRef<number | null>(null);

  const duration = Math.max(0, snap.durationMs);

  const elapsed = Math.min(
    duration,
    Math.max(
      0,
      snap.positionMs +
        (snap.status === "playing"
          ? Date.now() - snap.receivedAt
          : 0)
    )
  );

  // A new track invalidates any drag or optimistic seek from the old track.
  useEffect(() => {
    pendingPosition.current = null;
    setDragPosition(null);
    setOptimisticSeek(null);
  }, [snap.trackKey]);

  // Keep the selected position visible until Windows reports a matching seek,
  // or until the acknowledgement window expires.
  useEffect(() => {
    if (!optimisticSeek) return;

    const snapshotIsNewer = snap.receivedAt >= optimisticSeek.issuedAt;
    const positionMatches =
      Math.abs(snap.positionMs - optimisticSeek.positionMs) <= 1800;

    if (snapshotIsNewer && positionMatches) {
      setOptimisticSeek(null);
      return;
    }

    const remaining = Math.max(
      0,
      3000 - (Date.now() - optimisticSeek.issuedAt)
    );
    const timeout = window.setTimeout(() => {
      setOptimisticSeek(null);
    }, remaining);

    return () => window.clearTimeout(timeout);
  }, [optimisticSeek, snap.receivedAt, snap.positionMs]);

  const optimisticPosition = optimisticSeek
    ? Math.min(
        duration,
        optimisticSeek.positionMs +
          (snap.status === "playing"
            ? Math.max(0, Date.now() - optimisticSeek.issuedAt)
            : 0)
      )
    : null;

  const effectivePosition =
    dragPosition ?? optimisticPosition ?? elapsed;

  // Animate playback progress, but never fight a drag or pending seek.
  useEffect(() => {
    if (duration <= 0) {
      x.set(0);
      return;
    }

    if (dragPosition !== null || optimisticSeek !== null) {
      x.set(clamp01(effectivePosition / duration));
      return;
    }

    const start = clamp01(elapsed / duration);
    x.set(start);

    if (snap.status !== "playing") return;

    const animation = animate(x, 1, {
      duration: Math.max(0, ((1 - start) * duration) / 1000),
      ease: "linear"
    });

    return () => animation.stop();
  }, [
    snap,
    duration,
    elapsed,
    dragPosition,
    optimisticSeek,
    effectivePosition,
    x
  ]);

  const updatePosition = (position: number) => {
    const safePosition = Math.min(duration, Math.max(0, position));
    pendingPosition.current = safePosition;
    setDragPosition(safePosition);
  };

  const commitSeek = () => {
    const position = pendingPosition.current;

    if (position === null) return;

    pendingPosition.current = null;
    setDragPosition(null);

    // Update the UI immediately; Windows confirmation arrives asynchronously.
    setOptimisticSeek({
      positionMs: Math.round(position),
      issuedAt: Date.now()
    });

    onSeek(Math.round(position));
  };

  const displayedPosition = Math.min(
    duration,
    Math.max(0, effectivePosition)
  );

  return (
    <>
      {duration > 0 ? (
        <div className="seek-wrap">
          <div className="bar">
            <motion.i style={{ scaleX: x }} />
          </div>

          <input
            className="seek-input"
            type="range"
            min={0}
            max={duration}
            step={250}
            value={displayedPosition}
            aria-label="Seek playback position"
            aria-valuetext={`${fmt(displayedPosition)} of ${fmt(duration)}`}
            onChange={(e) => updatePosition(Number(e.target.value))}
            onPointerUp={commitSeek}
            onPointerCancel={commitSeek}
            onKeyUp={commitSeek}
            onBlur={commitSeek}
          />
        </div>
      ) : (
        <div className="bar">
          <motion.i style={{ scaleX: 0 }} />
        </div>
      )}

      <div className="times">
        {duration > 0 ? (
          <>
            <span>{fmt(displayedPosition)}</span>
            <span>{fmt(duration)}</span>
          </>
        ) : (
          <span>{friendlyApp(snap.app)} does not report progress</span>
        )}
      </div>
    </>
  );
}

function useSecondTick(active: boolean) {
  const [, setN] = useState(0);

  useEffect(() => {
    if (!active) return;

    const id = window.setInterval(() => setN((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [active]);
}

interface HeaderProps {
  onSettings: () => void;
  onAgenda: () => void;
  onTools: () => void;
  onClose: () => void;
}

function HeaderButtons({ onSettings, onAgenda, onTools, onClose }: HeaderProps) {
  return (
    <div className="hdr-btns">
      <button className="icon-btn" onClick={onTools} aria-label="Quick tools" title="Quick tools">⋯</button>
      <button className="icon-btn" onClick={onAgenda} aria-label="Today">
        <Cal width={16} height={16} />
      </button>
      <button className="icon-btn" onClick={onSettings} aria-label="Settings">
        <Gear width={16} height={16} />
      </button>
      <button className="icon-btn" onClick={onClose} aria-label="Collapse">
        <Chevron width={16} height={16} />
      </button>
    </div>
  );
}

export function ExpandedMedia({
  snap,
  onSettings,
  onAgenda,
  onTools,
  onClose,
  onCommand,
  onSeek
}: HeaderProps & {
  snap: MediaSnapshot;
  onCommand: (c: "toggle" | "next" | "prev") => void;
  onSeek: (positionMs: number) => void;
}) {
  useSecondTick(snap.status === "playing" && snap.durationMs > 0);

  const playing = snap.status === "playing";

  return (
    <div className="exp-media">
      <Art snap={snap} size={118} radius={24} />

      <div className="col">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={snap.trackKey}
            className="meta"
            initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -4, filter: "blur(3px)" }}
            transition={{ duration: 0.18 }}
          >
            <div className="title">{snap.title || "Unknown title"}</div>
            <div className="artist">{snap.artist || "Unknown artist"}</div>
            {snap.album ? <div className="album">{snap.album}</div> : null}
          </motion.div>
        </AnimatePresence>

        <div className="prog">
          <Progress snap={snap} onSeek={onSeek} />
        </div>

        <div className="ctrls">
          <button
            className="ctl"
            disabled={!snap.canPrev}
            onClick={() => onCommand("prev")}
            aria-label="Previous"
          >
            <Prev />
          </button>

          <button
            className="ctl main"
            disabled={!snap.canToggle}
            onClick={() => onCommand("toggle")}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? (
              <Pause width={20} height={20} />
            ) : (
              <Play width={20} height={20} />
            )}
          </button>

          <button
            className="ctl"
            disabled={!snap.canNext}
            onClick={() => onCommand("next")}
            aria-label="Next"
          >
            <Next />
          </button>
        </div>
      </div>

      <HeaderButtons
        onSettings={onSettings}
        onAgenda={onAgenda}
        onTools={onTools}
        onClose={onClose}
      />
    </div>
  );
}

export function ExpandedEmpty({
  unavailable,
  onSettings,
  onAgenda,
  onTools,
  onClose
}: HeaderProps & { unavailable: string | null }) {
  return (
    <div className="exp-empty">
      <div className="empty-title">
        {unavailable ? "Media access unavailable" : "Nothing playing"}
      </div>

      <div className="empty-hint">
        {unavailable ?? "Play something in Spotify, Edge, Chrome or Windows Media Player and it appears here."}
      </div>

      <HeaderButtons
        onSettings={onSettings}
        onAgenda={onAgenda}
        onTools={onTools}
        onClose={onClose}
      />
    </div>
  );
}

const PRESETS = Object.keys(PRESET_HUES) as AccentPreset[];

export function SettingsView({
  settings,
  onChange,
  onBack,
  calendarStatus,
  notifIssue
}: {
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  onBack: () => void;
  calendarStatus?: string;
  notifIssue: string | null;
}) {
  return (
    <div className="settings">
      <div className="set-head">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Back width={16} height={16} />
        </button>
        <span>Settings</span>
      </div>

      <label className="row">
        <span>Glass</span>
        <input
          type="range"
          min={0}
          max={100}
          value={settings.glass}
          onChange={(e) => onChange({ glass: Number(e.target.value) })}
        />
        <em>{settings.glass}</em>
      </label>

      <div className="row">
        <span>Colours</span>
        <div className="seg">
          {(["auto", "manual"] as const).map((m) => (
            <button
              key={m}
              className={settings.themeMode === m ? "on" : ""}
              onClick={() => onChange({ themeMode: m })}
            >
              {m === "auto" ? "From wallpaper" : "Choose"}
            </button>
          ))}
        </div>
      </div>

      <div className={`row swatches ${settings.themeMode === "manual" ? "" : "dim"}`}>
        <span />
        <div className="dots">
          {PRESETS.map((p) => (
            <button
              key={p}
              aria-label={p}
              className={settings.manualAccent === p ? "on" : ""}
              style={{ background: paletteFromPreset(p).dominant }}
              onClick={() => onChange({ manualAccent: p, themeMode: "manual" })}
            />
          ))}
        </div>
      </div>

      <label className="row">
        <span>Do not disturb</span>
        <button
          role="switch"
          aria-checked={settings.dnd}
          className={`switch ${settings.dnd ? "on" : ""}`}
          onClick={() => onChange({ dnd: !settings.dnd })}
        >
          <i />
        </button>
      </label>

      <label className="row">
        <span>Hide message text</span>
        <button
          role="switch"
          aria-checked={settings.hideContent}
          className={`switch ${settings.hideContent ? "on" : ""}`}
          onClick={() => onChange({ hideContent: !settings.hideContent })}
        >
          <i />
        </button>
      </label>

      <CalendarInput settings={settings} onChange={onChange} status={calendarStatus} />

      <label className="row">
        <span>Start with Windows</span>
        <button
          role="switch"
          aria-checked={settings.startWithWindows}
          className={`switch ${settings.startWithWindows ? "on" : ""}`}
          onClick={() => onChange({ startWithWindows: !settings.startWithWindows })}
        >
          <i />
        </button>
      </label>

      <div className="row hint-row">
        <span>Open or close</span>
        <em className="kbd">Ctrl + Alt + V</em>
      </div>

      {notifIssue ? (
        <div className="hintline small">Notifications: {notifIssue}</div>
      ) : null}
    </div>
  );
}

type QuickAction =
  | "volumeUp"
  | "volumeDown"
  | "brightnessUp"
  | "brightnessDown"
  | "openSettings"
  | "changeWallpaper"
  | "openExplorer"
  | "openCalculator"
  | "openSnippingTool";

const TOOL_ITEMS: {
  id: QuickAction;
  icon: string;
  title: string;
  subtitle: string;
}[] = [
  { id: "volumeUp", icon: "＋", title: "Volume up", subtitle: "Increase system volume" },
  { id: "volumeDown", icon: "－", title: "Volume down", subtitle: "Decrease system volume" },
  { id: "brightnessUp", icon: "☀", title: "Brightness up", subtitle: "Brighten built-in display" },
  { id: "brightnessDown", icon: "☾", title: "Brightness down", subtitle: "Dim built-in display" },
  { id: "openSettings", icon: "⚙", title: "Windows settings", subtitle: "Open system settings" },
  { id: "changeWallpaper", icon: "▧", title: "Change wallpaper", subtitle: "Open background settings" },
  { id: "openExplorer", icon: "▰", title: "File Explorer", subtitle: "Browse files and folders" },
  { id: "openCalculator", icon: "∑", title: "Calculator", subtitle: "Open Windows calculator" },
  { id: "openSnippingTool", icon: "✂", title: "Snipping Tool", subtitle: "Capture a screen region" }
];

export function QuickToolsView({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [brightness, setBrightness] = useState<number | null>(null);

  useEffect(() => {
    window.vyra.getSystemSnapshot()
      .then((v) => setBrightness(v.brightness))
      .catch(() => setBrightness(null));
  }, []);

  const run = async (id: QuickAction) => {
    setBusy(id);
    setMessage("");

    try {
      const result = await window.vyra.systemAction(id);
      setMessage(result.message || (result.ok ? "Done" : "Action unavailable"));

      if (id.startsWith("brightness") && result.ok) {
        const v = await window.vyra.getSystemSnapshot();
        setBrightness(v.brightness);
      }
    } catch {
      setMessage("Could not complete that action.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="quick-tools">
      <div className="set-head">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Back width={16} height={16} />
        </button>
        <span>Quick tools</span>
        <span className="tool-subhead">WINDOWS CONTROLS</span>
      </div>

      <div className="tool-grid">
        {TOOL_ITEMS.map((item) => (
          <button
            key={item.id}
            className="tool-tile"
            disabled={busy !== null}
            onClick={() => void run(item.id)}
          >
            <span className="tool-icon">{item.icon}</span>

            <span className="tool-copy">
              <b>{item.title}</b>
              <small>
                {item.id.startsWith("brightness") && brightness !== null
                  ? `${item.subtitle} · ${brightness}%`
                  : item.subtitle}
              </small>
            </span>

            <span className="tool-arrow">
              {busy === item.id ? "…" : "↗"}
            </span>
          </button>
        ))}
      </div>

      <div className="tool-status" aria-live="polite">
        {message || "Actions control Windows directly. Brightness depends on display hardware."}
      </div>
    </div>
  );
}
