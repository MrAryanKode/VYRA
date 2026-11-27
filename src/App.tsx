import { useCallback, useEffect, useState } from "react";
import type { Settings } from "./types";
import { Island } from "./island/Island";
import { useIsland } from "./island/useIsland";
import { useTheme } from "./theme/useTheme";

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    window.vyra.getSettings().then(setSettings).catch(() => {});
  }, []);

  const island = useIsland(settings);
  const art = island.media?.status === "playing" ? island.media.thumb : null;
  useTheme(settings, art);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s)); // instant feedback; main validates and persists
    window.vyra.setSettings(patch).then((saved) => saved && setSettings(saved)).catch(() => {});
  }, []);

  if (!settings) return null;
  return <Island island={island} settings={settings} onSettings={update} />;
}
