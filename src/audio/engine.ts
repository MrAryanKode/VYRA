import { useEffect, type RefObject } from "react";

/**
 * Real audio analysis of what your speakers are playing (Windows loopback via Electron).
 * The stream is read into a local AnalyserNode only: it is not recorded, stored, sent anywhere, or played back.
 */
class AudioEngine {
  ok = false;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private data = new Uint8Array(0);
  private starting: Promise<boolean> | null = null;
  private level = { bass: 0, low: 0, high: 0, treble: 0 };

  init(): Promise<boolean> {
    if (this.ok) return Promise.resolve(true);
    if (this.starting) return this.starting;
    this.starting = (async () => {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        // The screen video track only exists because the API requires it. Drop it immediately.
        stream.getVideoTracks().forEach((t) => { t.stop(); stream.removeTrack(t); });
        if (stream.getAudioTracks().length === 0) throw new Error("no loopback audio track");
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.55;
        ctx.createMediaStreamSource(stream).connect(analyser); // deliberately not connected to the speakers
        this.ctx = ctx;
        this.analyser = analyser;
        this.data = new Uint8Array(analyser.frequencyBinCount);
        this.ok = true;
        return true;
      } catch (err) {
        console.warn("[audio] loopback unavailable:", err);
        return false;
      } finally {
        if (!this.ok) this.starting = null; // allow a retry on the next click
      }
    })();
    return this.starting;
  }

  setActive(active: boolean) {
    if (!this.ctx) return;
    if (active && this.ctx.state === "suspended") void this.ctx.resume();
    if (!active && this.ctx.state === "running") void this.ctx.suspend(); // no CPU while nothing is playing
  }

  /** Smoothed 0..1 levels: bass (<250 Hz), low-mid, high-mid, treble. */
  sample() {
    if (!this.analyser) return this.level;
    this.analyser.getByteFrequencyData(this.data);
    const band = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += this.data[i];
      return Math.min(1, (sum / (to - from) / 255) * 1.7);
    };
    const next = { bass: band(1, 6), low: band(6, 22), high: band(22, 64), treble: band(64, 200) };
    for (const k of Object.keys(next) as (keyof typeof next)[]) {
      const v = next[k];
      this.level[k] += (v - this.level[k]) * (v > this.level[k] ? 0.6 : 0.14); // fast attack, slow release
    }
    return this.level;
  }
}

export const audioEngine = new AudioEngine();

/** Main triggers this with a user gesture on startup so getDisplayMedia is allowed. */
window.__vyraAudioInit = () => audioEngine.init();

const REST = 0.22;

/** Drives CSS variables on `target` from the live audio while `active`. ~30 fps, no work when idle. */
export function useAudioReactive(active: boolean, target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const set = (bass: number, a: number, b: number, c: number, d: number) => {
      el.style.setProperty("--bass", bass.toFixed(3));
      el.style.setProperty("--b1", a.toFixed(3));
      el.style.setProperty("--b2", b.toFixed(3));
      el.style.setProperty("--b3", c.toFixed(3));
      el.style.setProperty("--b4", d.toFixed(3));
    };
    if (!active) {
      audioEngine.setActive(false);
      set(0, REST, REST, REST, REST);
      return;
    }
    void audioEngine.init().then((ok) => { if (ok) audioEngine.setActive(true); });
    let raf = 0;
    let last = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < 32) return;
      last = t;
      if (!audioEngine.ok) return el.removeAttribute("data-live");
      el.setAttribute("data-live", "1");
      const l = audioEngine.sample();
      set(l.bass, Math.max(REST, l.bass), Math.max(REST, l.low), Math.max(REST, l.high), Math.max(REST, l.treble));
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, target]);
}
