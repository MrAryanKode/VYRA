
import { useEffect, useRef, useState } from "react";
import type { PowerStatus } from "../types";

interface BatteryManager extends EventTarget {
  level: number;
  charging: boolean;
  dischargingTime: number;
}

export interface BatteryInfo {
  percent: number;
  charging: boolean;
  pluggedIn: boolean;
  remainingMin: number | null;
}

export type BatteryEvent = "low" | "critical" | "charging" | "unplugged";

export function useBattery(onEvent: (e: BatteryEvent, info: BatteryInfo) => void): BatteryInfo | null {
  const [info, setInfo] = useState<BatteryInfo | null>(null);
  const cb = useRef(onEvent);
  cb.current = onEvent;

  useEffect(() => {
    let battery: BatteryManager | null = null;
    let cancelled = false;
    let prev: BatteryInfo | null = null;

    const publish = (now: BatteryInfo) => {
      setInfo(now);

      if (prev) {
        if (now.pluggedIn !== prev.pluggedIn) {
          cb.current(now.pluggedIn ? "charging" : "unplugged", now);
        } else if (!now.pluggedIn && prev.percent > 10 && now.percent <= 10) {
          cb.current("critical", now);
        } else if (!now.pluggedIn && prev.percent > 20 && now.percent <= 20) {
          cb.current("low", now);
        }
      }

      prev = now;
    };

    const native = (p: PowerStatus) => publish({
      percent: p.percent,
      charging: p.charging,
      pluggedIn: p.pluggedIn,
      remainingMin: null
    });

    const off = window.vyra.onPower(native);

    window.vyra.getPowerStatus()
      .then(p => { if (!cancelled && p) native(p); })
      .catch(() => {});

    const updateWeb = () => {
      if (!battery) return;

      publish({
        percent: Math.round(battery.level * 100),
        charging: battery.charging,
        pluggedIn: battery.charging,
        remainingMin: Number.isFinite(battery.dischargingTime)
          ? Math.round(battery.dischargingTime / 60)
          : null
      });
    };

    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManager>;
    };

    nav.getBattery?.().then(b => {
      if (cancelled) return;

      battery = b;
      if (!prev) updateWeb();

      b.addEventListener("levelchange", updateWeb);
      b.addEventListener("chargingchange", updateWeb);
      b.addEventListener("dischargingtimechange", updateWeb);
    }).catch(() => {});

    return () => {
      cancelled = true;
      off();

      if (battery) {
        battery.removeEventListener("levelchange", updateWeb);
        battery.removeEventListener("chargingchange", updateWeb);
        battery.removeEventListener("dischargingtimechange", updateWeb);
      }
    };
  }, []);

  return info;
}
