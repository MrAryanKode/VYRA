import test from "node:test";
import assert from "node:assert/strict";
import { derive, initialCtx, reduce, type Ctx, type IslandEvent } from "../src/island/machine";
import { profileFor, PROFILES } from "../src/island/motion";
import { BOXES } from "../src/island/layout";
import { extractPalette, paletteFromPreset } from "../src/theme/palette";
import type { AppNotification, MediaSnapshot } from "../src/types";

const media = (status: MediaSnapshot["status"], trackKey = "a"): MediaSnapshot => ({
  app: "Spotify.exe", title: "t", artist: "a", album: "", status, positionMs: 0, durationMs: 1000,
  receivedAt: 0, trackKey, canPrev: true, canNext: true, canToggle: true, thumb: null
});
const card = (category: AppNotification["category"] = "message"): AppNotification => ({ id: "x", app: "App", title: "t", body: "b", category, arrivedAt: 0 });
const run = (evs: IslandEvent[], from: Ctx = initialCtx) => evs.reduce(reduce, from);
const view = (evs: IslandEvent[]) => derive(run(evs));

test("idle by default, hover and leave", () => {
  assert.equal(derive(initialCtx).state, "IDLE");
  assert.equal(view([{ type: "HOVER_ENTER" }]).state, "HOVER");
  assert.equal(view([{ type: "HOVER_ENTER" }, { type: "HOVER_LEAVE" }]).state, "IDLE");
});

test("music states follow real playback status; stopped returns to idle", () => {
  assert.equal(view([{ type: "MEDIA", media: media("playing") }]).state, "MUSIC_PLAYING");
  assert.equal(view([{ type: "MEDIA", media: media("paused") }]).state, "MUSIC_PAUSED");
  assert.equal(view([{ type: "MEDIA", media: media("playing") }, { type: "MEDIA", media: media("stopped") }]).state, "IDLE");
  assert.equal(view([{ type: "MEDIA", media: media("playing") }, { type: "MEDIA", media: null }]).state, "IDLE");
});

test("a paused session left alone goes idle; a new track or resume clears it", () => {
  const stale = [{ type: "MEDIA", media: media("paused") }, { type: "PAUSED_STALE" }] as IslandEvent[];
  assert.equal(view(stale).state, "IDLE");
  assert.equal(view([...stale, { type: "MEDIA", media: media("paused") }]).state, "IDLE", "re-sync keeps it idle");
  assert.equal(view([...stale, { type: "MEDIA", media: media("paused", "b") }]).state, "MUSIC_PAUSED");
  assert.equal(view([...stale, { type: "MEDIA", media: media("playing") }]).state, "MUSIC_PLAYING");
});

test("expanded toggles and picks the right layout", () => {
  assert.equal(view([{ type: "TOGGLE" }]).layout, "expanded-empty");
  assert.equal(view([{ type: "MEDIA", media: media("playing") }, { type: "TOGGLE" }]).layout, "expanded-media");
  assert.equal(view([{ type: "TOGGLE" }, { type: "PANEL", panel: "settings" }]).layout, "settings");
  assert.equal(view([{ type: "TOGGLE" }, { type: "TOGGLE" }]).state, "IDLE");
  assert.equal(view([{ type: "PANEL", panel: "settings" }]).layout, "idle", "panel ignored when collapsed");
});

test("call beats notification; download never interrupts an active call", () => {
  const push = (id: string, state: any): IslandEvent => ({ type: "TRANSIENT_PUSH", transient: { id, state, card: card() } });
  assert.equal(view([push("n", "NOTIFICATION"), push("c", "INCOMING_CALL")]).state, "INCOMING_CALL");
  assert.equal(view([push("c", "INCOMING_CALL"), push("n", "NOTIFICATION")]).state, "INCOMING_CALL");
  assert.equal(view([push("c", "ACTIVE_CALL"), push("d", "DOWNLOAD_ACTIVE")]).state, "ACTIVE_CALL");
  assert.equal(view([push("d", "DOWNLOAD_ACTIVE"), push("n", "NOTIFICATION")]).state, "NOTIFICATION");
});

test("layouts: calls get the call layout, others the notification layout, stacking is counted", () => {
  const push = (id: string, state: any): IslandEvent => ({ type: "TRANSIENT_PUSH", transient: { id, state, card: card() } });
  assert.equal(view([push("c", "INCOMING_CALL")]).layout, "call");
  assert.equal(view([push("n", "NOTIFICATION")]).layout, "notification");
  const v = view([push("a", "NOTIFICATION"), push("b", "NOTIFICATION"), push("c", "NOTIFICATION")]);
  assert.equal(v.transient?.id, "c", "newest of equal priority shows first");
  assert.equal(v.stacked, 2);
  assert.equal(view([{ type: "TOGGLE" }, { type: "PANEL", panel: "agenda" }]).layout, "agenda");
  assert.equal(profileFor("idle", "notification"), "alertIn");
  assert.equal(profileFor("notification", "idle"), "alertOut");
});

test("ending a temporary event restores the previous state", () => {
  const base: IslandEvent[] = [{ type: "MEDIA", media: media("playing") }];
  const v = view([...base, { type: "TRANSIENT_PUSH", transient: { id: "n", state: "NOTIFICATION", card: card() } }, { type: "TRANSIENT_END", id: "n" }]);
  assert.equal(v.state, "MUSIC_PLAYING");
});

test("expanded blocks low-priority takeovers but not calls", () => {
  const open: IslandEvent[] = [{ type: "TOGGLE" }];
  assert.equal(view([...open, { type: "TRANSIENT_PUSH", transient: { id: "n", state: "NOTIFICATION", card: card() } }]).state, "EXPANDED");
  assert.equal(view([...open, { type: "TRANSIENT_PUSH", transient: { id: "c", state: "INCOMING_CALL", card: card("call") } }]).state, "INCOMING_CALL");
});

test("every layout has a box and every transition has a spring profile", () => {
  const keys = Object.keys(BOXES) as (keyof typeof BOXES)[];
  for (const a of keys) for (const b of keys) assert.ok(PROFILES[profileFor(a, b)], `${a}->${b}`);
  assert.equal(profileFor("idle", "expanded-media"), "open");
  assert.equal(profileFor("expanded-media", "idle"), "close");
  assert.equal(profileFor("idle", "music"), "musicIn");
});

function img(fill: (i: number) => [number, number, number]): Uint8Array {
  const n = 64 * 64, out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const [r, g, b] = fill(i); out.set([r, g, b, 255], i * 4); }
  return out;
}
const hueOf = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

test("palette: blue wallpaper gives a blue dominant colour, not an average mud", () => {
  const p = extractPalette(img((i) => (i % 10 === 0 ? [240, 160, 60] : [30, 90, 200])));
  const h = hueOf(p.dominant);
  assert.ok(h > 195 && h < 235, `dominant hue ${h}`);
  assert.equal(p.monochrome, false);
  assert.equal(p.temperature, "cool");
});

test("palette: greyscale wallpaper is detected as monochrome", () => {
  const p = extractPalette(img((i) => { const v = 40 + (i % 150); return [v, v, v]; }));
  assert.equal(p.monochrome, true);
});

test("palette: warm wallpaper", () => {
  const p = extractPalette(img(() => [230, 120, 30]));
  assert.equal(p.temperature, "warm");
  assert.ok(hueOf(p.dominant) > 15 && hueOf(p.dominant) < 45);
});

test("manual presets produce full palettes", () => {
  assert.equal(paletteFromPreset("graphite").monochrome, true);
  assert.ok(paletteFromPreset("emerald").dominant.startsWith("#"));
});
