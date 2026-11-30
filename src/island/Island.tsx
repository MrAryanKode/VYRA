
import { useMemo, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { MediaCommand, Settings } from "../types";
import { BOXES, TOP_MARGIN } from "./layout";
import type { LayoutKey } from "./machine";
import { PROFILES, profileFor, REDUCED_MOTION } from "./motion";
import type { IslandApi } from "./useIsland";
import { audioEngine, useAudioReactive } from "../audio/engine";
import { AgendaView, CallView, ChargingView, NotificationView } from "./Cards";
import {
  ExpandedEmpty,
  ExpandedMedia,
  IdleView,
  MusicCompact,
  QuickToolsView,
  SettingsView
} from "./Views";

type Kind =
  | "idle"
  | "music"
  | "paused"
  | "expanded-media"
  | "expanded-empty"
  | "settings"
  | "agenda"
  | "tools"
  | "notification"
  | "call"
  | "charging";

const kindOf = (l: LayoutKey) => l.replace("-hover", "") as Kind;

/**
 * Content is laid out at its own final size and clipped by the morphing pill,
 * so nothing reflows mid-animation.
 * Only opacity and a few pixels of travel animate here, which keeps it on the GPU.
 */
function Layer({
  kind,
  children
}: {
  kind: Kind;
  children: ReactNode;
}) {
  const b = BOXES[kind];

  return (
    <motion.div
      className="layer"
      style={{
        width: b.w,
        height: b.h,
        marginLeft: -b.w / 2
      }}
      initial={{ opacity: 0, y: 6 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: {
          duration: 0.26,
          delay: 0.08,
          ease: [0.22, 1, 0.36, 1]
        }
      }}
      exit={{
        opacity: 0,
        y: -3,
        transition: { duration: 0.09 }
      }}
    >
      {children}
    </motion.div>
  );
}

export function Island({
  island,
  settings,
  onSettings
}: {
  island: IslandApi;
  settings: Settings;
  onSettings: (p: Partial<Settings>) => void;
}) {
  const {
    view,
    media,
    unavailable,
    history,
    calendar,
    battery,
    notifIssue,
    dispatch,
    dismiss,
    interaction,
    onPointerEnter,
    onPointerLeave
  } = island;

  const reduced = useReducedMotion();
  const box = BOXES[view.layout];
  const kind = kindOf(view.layout);
  const pillRef = useRef<HTMLDivElement>(null);

  // One coordinator: the spring profile is chosen once per layout change.
  const prev = useRef<LayoutKey>(view.layout);

  const profile = useMemo(() => {
    const p = PROFILES[profileFor(prev.current, view.layout)];
    prev.current = view.layout;
    return p;
  }, [view.layout]);

  useAudioReactive(media?.status === "playing" && !reduced, pillRef);

  const command = (c: MediaCommand) => {
    void window.vyra.mediaCommand(c);
  };

  // Send the requested position to the Windows media session.
  const seek = (positionMs: number) => {
    if (!Number.isFinite(positionMs) || positionMs < 0) return;

    void window.vyra.seekMedia(Math.round(positionMs)).catch((error) => {
      console.error("[VYRA MEDIA] Seek failed:", error);
    });
  };

  const isExpanded = interaction === "expanded";
  const card = view.transient?.card;

  const layerKey =
    card &&
    (kind === "notification" || kind === "call" || kind === "charging")
      ? `${kind}:${card.id}`
      : kind;

  const goPanel = (panel: "main" | "settings" | "agenda" | "tools") => {
    dispatch({ type: "PANEL", panel });
  };

  const header = {
    onSettings: () => goPanel("settings"),
    onAgenda: () => goPanel("agenda"),
    onTools: () => goPanel("tools"),
    onClose: () => dispatch({ type: "COLLAPSE" })
  };

  return (
    <div className="stage">
      <motion.div
        ref={pillRef}
        className={`pill ${kind}`}
        initial={false}
        animate={{
          width: box.w,
          height: box.h,
          borderRadius: box.r
        }}
        transition={
          reduced
            ? REDUCED_MOTION
            : {
                width: profile.width,
                height: profile.height,
                borderRadius: profile.radius
              }
        }
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onClick={() => {
          void audioEngine.init();

          if (
            !isExpanded &&
            kind !== "notification" &&
            kind !== "call"
          ) {
            dispatch({ type: "TOGGLE" });
          }
        }}
        style={{ top: TOP_MARGIN }}
      >
        <div className="sheen" />

        <AnimatePresence initial={false} mode="wait">
          <Layer key={layerKey} kind={kind}>
            {kind === "idle" && <IdleView />}

            {(kind === "music" || kind === "paused") && media && (
              <MusicCompact snap={media} />
            )}

            {kind === "expanded-media" && media && (
              <ExpandedMedia
                snap={media}
                onCommand={command}
                onSeek={seek}
                {...header}
              />
            )}

            {kind === "expanded-empty" && (
              <ExpandedEmpty
                unavailable={unavailable}
                {...header}
              />
            )}

            {kind === "settings" && (
              <SettingsView
                settings={settings}
                onChange={onSettings}
                onBack={() => goPanel("main")}
                calendarStatus={
                  calendar && !calendar.status.ok
                    ? calendar.status.reason
                    : undefined
                }
                notifIssue={notifIssue}
              />
            )}

            {kind === "tools" && (
              <QuickToolsView onBack={() => goPanel("main")} />
            )}

            {kind === "agenda" && (
              <AgendaView
                calendar={calendar}
                history={history}
                battery={battery}
                hasCalendar={settings.calendarUrl !== ""}
                issue={notifIssue}
                dnd={settings.dnd}
                hideContent={settings.hideContent}
                onBack={() => goPanel("main")}
                onToggleDnd={() =>
                  onSettings({ dnd: !settings.dnd })
                }
              />
            )}

            {kind === "notification" && card && (
              <NotificationView
                card={card}
                stacked={view.stacked ?? 0}
                hide={settings.hideContent}
                canOpen={/^\d+$/.test(card.id)}
                onOpen={() => {
                  void window.vyra.openApp(card.id);
                  dismiss(card.id);
                }}
                onDismiss={() => dismiss(card.id)}
              />
            )}

            {kind === "charging" && card && (
              <ChargingView card={card} />
            )}

            {kind === "call" && card && (
              <CallView
                card={card}
                canOpen={/^\d+$/.test(card.id)}
                onOpen={() => {
                  void window.vyra.openApp(card.id);
                  dismiss(card.id);
                }}
                onDismiss={() => dismiss(card.id)}
              />
            )}
          </Layer>
        </AnimatePresence>

        <div className="rim" />
      </motion.div>
    </div>
  );
}
