"use strict";
const IS_STORE_BUILD =
  require("../package.json").distribution === "microsoft-store";
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { app, BrowserWindow, ipcMain, screen, globalShortcut, Tray, Menu, nativeImage, session, desktopCapturer, net } = require("electron");
const { SettingsStore } = require("./services/settings");
const { MediaService } = require("./services/media");
const { WallpaperWatcher, readWallpaperDataUrl } = require("./services/wallpaper");
const { NotificationService } = require("./services/notifications");
const { CalendarService } = require("./services/calendar");
const { log } = require("./services/log");
const {
  initializeUpdater,
  checkForUpdates,
  disposeUpdater
} = require("./services/updater");

const DEV = process.env.VYRA_DEV === "1";

// Keep development data, cache and instance lock separate from installed VYRA.
if (DEV) {
  app.setPath("userData", path.join(app.getPath("appData"), "VYRA-dev"));
}
// Keep in sync with src/island/layout.ts. The window never resizes: the pill morphs inside it.
const WIN_W = 560;
const WIN_H = 560;

// Keep animations at full rate even when the overlay is covered by another window.
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");
app.commandLine.appendSwitch("disable-renderer-backgrounding");

if (!app.requestSingleInstanceLock()) {
  app.quit();
}
app.setAppUserModelId("com.vyra.island");

let win = null;
let tray = null;
let settings = null;
let media = null;
let wallpaper = null;
let notifs = null;
let calendar = null;
const aumidById = new Map(); // notification id -> app id, so "Open app" can only launch apps we actually saw
let visible = true;
let registeredShortcut = null;



const appIconCache = new Map();

async function getNotificationIcon(aumid) {
  if (!aumid || process.platform !== "win32") return null;

  if (appIconCache.has(aumid)) {
    return appIconCache.get(aumid);
  }

  const pending = (async () => {
    try {
      const whatsappPackage = await (async () => {
        if (
          aumid.includes("com.whatsapp") ||
          aumid.includes("WhatsAppDesktop")
        ) {
          return await app.getFileIcon(
            "C:\\Windows\\System32\\imageres.dll",
            { size: "large" }
          ).catch(() => null);
        }
        return null;
      })();

      // Resolve Phone Link's relayed WhatsApp identity to WhatsApp Desktop.
      const isWhatsApp =
        aumid.includes("YourPhoneNotifications_com.whatsapp") ||
        aumid.includes("WhatsAppDesktop");

      if (isWhatsApp) {
        const packageRoot =
          "C:\\Program Files\\WindowsApps";

        const { execFile } = require("node:child_process");
        const { promisify } = require("node:util");
        const execFileAsync = promisify(execFile);

        const { stdout } = await execFileAsync(
          "powershell.exe",
          [
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            `Get-AppxPackage -Name '5319275A.WhatsAppDesktop' | Select-Object -First 1 -ExpandProperty InstallLocation`
          ],
          { timeout: 8000, windowsHide: true }
        );

        const installLocation = stdout.trim();

        if (installLocation) {
          const candidates = [
            path.join(installLocation, "Assets", "StoreLogo.scale-200.png"),
            path.join(installLocation, "Assets", "StoreLogo.png")
          ];

          for (const iconPath of candidates) {
            if (!fs.existsSync(iconPath)) continue;

            const image = nativeImage.createFromPath(iconPath);

            if (!image.isEmpty()) {
              return image.resize({
                width: 64,
                height: 64
              }).toDataURL();
            }
          }
        }
      }

      // Fallback: use the original Windows application's icon.
      const image = await app.getFileIcon(aumid, {
        size: "large"
      }).catch(() => null);

      if (image && !image.isEmpty()) {
        return image.resize({
          width: 64,
          height: 64
        }).toDataURL();
      }

      return null;
    } catch (error) {
      console.warn("[VYRA ICON]", error.message);
      return null;
    }
  })();

  appIconCache.set(aumid, pending);

  const result = await pending;
  appIconCache.set(aumid, result);

  return result;
}



const send = (channel, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
};

function place() {
  if (!win || win.isDestroyed()) return;
  const { x, y, width } = screen.getPrimaryDisplay().bounds;
  win.setBounds({ x: Math.round(x + (width - WIN_W) / 2), y, width: WIN_W, height: WIN_H });
}

function createWindow() {
  win = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false, // clicking the island must never steal focus from the app you are using
    show: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      webSecurity: true,
      devTools: DEV
    }
  });
  win.setAlwaysOnTop(true, "screen-saver");
  // Fully click-through until the pointer is over the pill (renderer reports this).
  win.setIgnoreMouseEvents(true, { forward: true });
  place();

  // Block any navigation or popup away from our own page.
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("http://127.0.0.1:5173") && !url.startsWith("file://")) e.preventDefault();
  });

  if (DEV) win.loadURL("http://127.0.0.1:5173");
  else win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  win.once("ready-to-show", () => win.showInactive());
  // Start system-audio loopback analysis (local only). executeJavaScript with userGesture satisfies getDisplayMedia.
  win.webContents.on("did-finish-load", () => {
    win.webContents.executeJavaScript("window.__vyraAudioInit && window.__vyraAudioInit()", true).catch(() => {});
    if (media && media.last) send("media:update", media.last);
  });
  win.on("closed", () => { win = null; });
}

/** Every IPC call must come from our own window. */
const fromUs = (event) => win && !win.isDestroyed() && event.sender === win.webContents;

function registerShortcut() {
  if (registeredShortcut) globalShortcut.unregister(registeredShortcut);
  registeredShortcut = null;
  const accel = DEV
  ? "CommandOrControl+Alt+Shift+V"
  : settings.get().shortcut;
  try {
    if (globalShortcut.register(accel, () => send("island:toggle"))) registeredShortcut = accel;
    else console.error(`[shortcut] ${accel} is taken by another app`);
  } catch (err) {
    console.error("[shortcut] invalid accelerator:", err.message);
  }
}

function applyLoginItem() {
  // Only register the installed app; in dev this would register electron.exe.
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.get().startWithWindows });
}


/** Fixed, allow-listed Windows actions. No arbitrary shell commands cross IPC. */
function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
      { windowsHide: true, timeout: 7000, maxBuffer: 256 * 1024 }, (err, stdout, stderr) => {
        if (err) return reject(new Error(String(stderr || err.message).trim().slice(0, 240)));
        resolve(String(stdout || "").trim());
      });
  });
}

async function systemAction(action) {
  if (process.platform !== "win32") return { ok: false, message: "This control requires Windows 11." };
  const scripts = {
    volumeUp: `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class VyraVolumeNative { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }' ; [VyraVolumeNative]::keybd_event(0xAF,0,0,[UIntPtr]::Zero); [VyraVolumeNative]::keybd_event(0xAF,0,2,[UIntPtr]::Zero); "Volume increased"`,
    volumeDown: `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class VyraVolumeNative { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }' ; [VyraVolumeNative]::keybd_event(0xAE,0,0,[UIntPtr]::Zero); [VyraVolumeNative]::keybd_event(0xAE,0,2,[UIntPtr]::Zero); "Volume decreased"`,
    brightnessUp: `$m=Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1; $c=[int]$m.CurrentBrightness; $n=[Math]::Min(100,$c+10); Invoke-CimMethod -InputObject (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Select-Object -First 1) -MethodName WmiSetBrightness -Arguments @{Timeout=1;Brightness=$n} | Out-Null; "Brightness $n%"`,
    brightnessDown: `$m=Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1; $c=[int]$m.CurrentBrightness; $n=[Math]::Max(0,$c-10); Invoke-CimMethod -InputObject (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Select-Object -First 1) -MethodName WmiSetBrightness -Arguments @{Timeout=1;Brightness=$n} | Out-Null; "Brightness $n%"`,
    openSettings: `Start-Process 'ms-settings:'; "Windows Settings opened"`,
    changeWallpaper: `Start-Process 'ms-settings:personalization-background'; "Wallpaper settings opened"`,
    openExplorer: `Start-Process explorer.exe; "File Explorer opened"`,
    openCalculator: `Start-Process calc.exe; "Calculator opened"`,
    openSnippingTool: `Start-Process SnippingTool.exe; "Snipping Tool opened"`
  };
  if (!Object.prototype.hasOwnProperty.call(scripts, action)) return { ok: false, message: "Unsupported action." };
  try {
    const message = await runPowerShell(scripts[action]);
    return { ok: true, message };
  } catch (err) {
    const msg = String(err.message || err);
    if (action.startsWith("brightness")) return { ok: false, message: "Brightness control is unavailable for this display. Try Windows Settings > System > Display." };
    return { ok: false, message: msg };
  }
}

async function getSystemSnapshot() {
  if (process.platform !== "win32") return { brightness: null };
  try {
    const raw = await runPowerShell(`$m=Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1; if($m){[int]$m.CurrentBrightness}else{'null'}`);
    const n = Number(raw);
    return { brightness: Number.isFinite(n) ? n : null };
  } catch { return { brightness: null }; }
}


let powerTimer = null;
let lastPowerKey = "";
async function readPowerStatus() {
  if (process.platform !== "win32") return null;
  const script = `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; [StructLayout(LayoutKind.Sequential)] public struct VYRA_POWER_STATUS { public byte ACLineStatus; public byte BatteryFlag; public byte BatteryLifePercent; public byte SystemStatusFlag; public uint BatteryLifeTime; public uint BatteryFullLifeTime; } public class VYRA_POWER { [DllImport("kernel32.dll")] public static extern bool GetSystemPowerStatus(out VYRA_POWER_STATUS s); }'; $s=New-Object VYRA_POWER_STATUS; if([VYRA_POWER]::GetSystemPowerStatus([ref]$s)){ @{percent=[int]$s.BatteryLifePercent; ac=($s.ACLineStatus -eq 1); charging=(($s.BatteryFlag -band 8) -ne 0); present=(($s.BatteryFlag -band 128) -eq 0)} | ConvertTo-Json -Compress }`;
  try {
    const raw = await runPowerShell(script);
    const v = JSON.parse(raw);
    if (!v || !v.present || v.percent < 0 || v.percent > 100) return null;
    return { percent: v.percent, charging: !!v.charging && !!v.ac, pluggedIn: !!v.ac };
  } catch { return null; }
}
function startPowerWatcher() {
  const tick = async () => {
    const power = await readPowerStatus();
    if (!power) return;
    const key = `${power.percent}|${power.charging}|${power.pluggedIn}`;
    if (key !== lastPowerKey) {
      const previous = lastPowerKey;
      lastPowerKey = key;
      send("power:update", { ...power, changed: !!previous, timestamp: Date.now() });
    }
  };
  void tick();
  powerTimer = setInterval(tick, 5000);
}

function registerIpc() {
  ipcMain.handle("updates:check", (e) => {
  if (!fromUs(e)) return null;
  return IS_STORE_BUILD ? null : checkForUpdates();
});
  ipcMain.handle("settings:get", (e) => (fromUs(e) ? settings.get() : null));
  ipcMain.handle("settings:set", (e, patch) => {
    if (!fromUs(e)) return null;
    const before = settings.get();
    const next = settings.patch(patch);
    if (next.startWithWindows !== before.startWithWindows) applyLoginItem();
    if (next.shortcut !== before.shortcut) registerShortcut();
    if (next.calendarUrl !== before.calendarUrl) calendar.setUrl(next.calendarUrl);
    return next;
  });

  ipcMain.handle("media:command", (e, cmd) => {
    if (!fromUs(e) || !media || typeof cmd !== "string") {
      return false;
    }

    const standardCommands = new Set([
      "toggle",
      "play",
      "pause",
      "next",
      "prev"
    ]);

    const isSeekCommand = /^seek:\d+$/.test(cmd);

    if (isSeekCommand) {
      const position = Number(cmd.slice(5));

      if (!Number.isSafeInteger(position) || position < 0) {
        return false;
      }
    } else if (!standardCommands.has(cmd)) {
      return false;
    }

    return media.command(cmd);
  });

  ipcMain.handle("media:get", (e) => (fromUs(e) && media ? media.last : null));
  ipcMain.handle("notif:history", async (e) => {
  if (!fromUs(e) || !notifs) return [];

  const history = notifs.history || [];

  return Promise.all(
    history.map(async (item) => {
      if (item.id && item.aumid) {
        aumidById.set(String(item.id), item.aumid);
      }

      const iconDataUrl =
        item.iconDataUrl ||
        (item.aumid ? await getNotificationIcon(item.aumid) : null);

      const { aumid, ...safe } = item;

      return {
        ...safe,
        iconDataUrl
      };
    })
  );
});
  ipcMain.handle("calendar:get", (e) => (fromUs(e) && calendar ? { events: calendar.agenda, status: calendar.status } : null));
  ipcMain.handle("app:open", (e, id) => {
    if (!fromUs(e) || typeof id !== "string") return;
    const aumid = aumidById.get(id);
    if (aumid && /^[\w.!\-]+$/.test(aumid)) execFile("explorer.exe", [`shell:AppsFolder\\${aumid}`], { windowsHide: true }, () => {});
  });
  ipcMain.on("island:focusable", (e, v) => {
    // Only text fields need the keyboard; otherwise the island must never take focus from your apps.
    if (!fromUs(e) || typeof v !== "boolean") return;
    win.setFocusable(v);
    if (v) win.focus();
  });
  ipcMain.handle("wallpaper:get", (e) => (fromUs(e) ? readWallpaperDataUrl() : null));
  ipcMain.handle("system:action", (e, action) => (fromUs(e) && typeof action === "string" ? systemAction(action) : { ok: false, message: "Unauthorized." }));
  ipcMain.handle("system:snapshot", (e) => (fromUs(e) ? getSystemSnapshot() : { brightness: null }));
  ipcMain.handle("power:get", (e) => (fromUs(e) ? readPowerStatus() : null));
  ipcMain.on("island:interactive", (e, interactive) => {
    if (!fromUs(e) || typeof interactive !== "boolean") return;
    win.setIgnoreMouseEvents(!interactive, { forward: true });
  });
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "..", "assets", "tray.png")));
  tray.setToolTip("VYRA");
  const rebuild = () =>
    tray.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: visible ? "Hide island" : "Show island",
          click: () => {
            visible = !visible;
            if (visible) win.showInactive(); else win.hide();
            rebuild();
          }
        },
        { label: "Open island", click: () => send("island:toggle") },
        { type: "separator" },
        { label: "Quit VYRA", click: () => app.quit() }
      ])
    );
  rebuild();
}

function registerAudioLoopback() {
  // Lets the renderer analyse what your speakers are playing. Audio never leaves the app: it is only read
  // into a local analyser to drive the visuals. Only our own window may ask.
  session.defaultSession.setDisplayMediaRequestHandler(
    (request, callback) => {
      if (!win || win.isDestroyed() || request.frame !== win.webContents.mainFrame) return callback({});
      desktopCapturer
        .getSources({ types: ["screen"], thumbnailSize: { width: 0, height: 0 } })
        .then((sources) => callback(sources[0] ? { video: sources[0], audio: "loopback" } : {}))
        .catch(() => callback({}));
    },
    { useSystemPicker: false }
  );
}

app.whenReady().then(() => {
  settings = new SettingsStore();
  createWindow();
  if (!IS_STORE_BUILD) initializeUpdater(send);
  registerAudioLoopback();
  startPowerWatcher();
  registerIpc();
  registerShortcut();
  applyLoginItem();
  createTray();

  media = new MediaService({ log: (m) => log("media", m) });
  const artworkCache = new Map();
  media.on("message", (m) => {
    send("media:update", m);
    // GSMTC artwork is authoritative. If the player/browser supplies no thumbnail,
    // use Apple's public catalogue as a best-effort fallback for a real track match.
    if (m.type !== "session" || m.thumb || !m.title || !m.artist || m.title === "Unknown title") return;
    const key = `${m.title}|${m.artist}`.toLowerCase();
    if (artworkCache.has(key)) {
      const cached = artworkCache.get(key);
      if (cached) { m.thumb = cached; if (media.last && media.last.trackKey === m.trackKey) media.last.thumb = cached; send("media:update", m); }
      return;
    }
    artworkCache.set(key, null);
    (async () => {
      try {
        const clean = (v) => String(v || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
          .replace(/\s*-\s*topic\b/ig, "").replace(/\b(topic|official|lyrics?|audio|video|visualizer|vevo)\b/ig, "")
          .replace(/\(.*?\)|\[.*?\]/g, " ").replace(/\b(feat|ft)\.?\b.*$/i, "")
          .toLowerCase().replace(/[^a-z0-9]+/g, "");
        const wantedTitle = clean(m.title);
        const artistTokens = String(m.artist).replace(/-\\s*Topic/ig, "").toLowerCase().match(/[a-z0-9]{3,}/g) || [];
        const queries = [...new Set([`${m.title} ${String(m.artist).replace(/-\s*Topic/ig, "")}`, m.title])];
        let results = [];
        for (const q of queries) {
          const response = await net.fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=15`, { signal: AbortSignal.timeout(6500) });
          if (response.ok) {
            const data = await response.json();
            results.push(...(data.results || []));
          }
          if (results.some((item) => clean(item.trackName) === wantedTitle && item.artworkUrl100)) break;
        }
        const candidates = results.filter((item) => {
          const candidateTitle = clean(item.trackName);
          return candidateTitle && (candidateTitle === wantedTitle || candidateTitle.includes(wantedTitle) || wantedTitle.includes(candidateTitle)) && item.artworkUrl100;
        });
        const score = (item) => {
          const candidateArtist = clean(item.artistName);
          const title = clean(item.trackName);
          return (title === wantedTitle ? 100 : 0) +
            artistTokens.reduce((n, token) => n + (candidateArtist.includes(token) ? 12 : 0), 0) +
            (item.artworkUrl600 ? 2 : 0);
        };
        const match = candidates.sort((a, b) => score(b) - score(a))[0];
        if (!match) return;
        const artUrl = String(match.artworkUrl600 || match.artworkUrl100).replace(/\d+x\d+bb\./, "600x600bb.").replace(/^http:/, "https:");
        const art = await net.fetch(artUrl, { signal: AbortSignal.timeout(6500) });
        if (!art.ok) return;
        const bytes = Buffer.from(await art.arrayBuffer());
        if (!bytes.length || bytes.length > 3_000_000) return;
        const mime = art.headers.get("content-type") || "image/jpeg";
        if (!/^image\/(jpeg|png|webp)$/.test(mime)) return;
        const dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;
        artworkCache.set(key, dataUrl);
        if (media.last && media.last.type === "session" && media.last.trackKey === m.trackKey && !media.last.thumb) {
          media.last.thumb = dataUrl;
          send("media:update", media.last);
        }
      } catch { /* artwork lookup is optional; keep the native placeholder */ }
    })();
  });
  media.start();

  notifs = new NotificationService({ log: (m) => log("notifications", m) });
notifs.on("notification", (n) => {
  aumidById.set(n.id, n.aumid);

  if (aumidById.size > 100) {
    aumidById.delete(aumidById.keys().next().value);
  }

  const { aumid: _omit, ...safe } = n;

  // Display immediately. Do not wait for PowerShell or icon resolution.
  send("notif:new", safe);

  // Resolve the original application icon in the background.
  getNotificationIcon(n.aumid)
    .then((iconDataUrl) => {
      if (!iconDataUrl) return;

      send("notif:icon", {
        id: n.id,
        iconDataUrl
      });
    })
    .catch((error) => {
      console.warn("[VYRA ICON]", error.message);
    });
});
  notifs.on("end", (id) => send("notif:end", id));
  notifs.on("status", (st) => send("notif:status", st));
  notifs.start();

  calendar = new CalendarService({
    log: (m) => log("calendar", m),
    fetchText: async (url) => {
      const res = await net.fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`Calendar link returned HTTP ${res.status}`);
      const text = await res.text();
      if (text.length > 4_000_000) throw new Error("Calendar file is too large.");
      if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error("That link is not an iCal (.ics) calendar.");
      return text;
    }
  });
  calendar.on("update", (u) => send("calendar:update", u));
  calendar.on("alert", (o) => send("calendar:alert", o));
  calendar.setUrl(settings.get().calendarUrl);

  wallpaper = new WallpaperWatcher();
  wallpaper.on("changed", (dataUrl) => send("wallpaper:changed", dataUrl));
  wallpaper.start();

  screen.on("display-metrics-changed", place);
  screen.on("display-added", place);
  screen.on("display-removed", place);
});

app.on("second-instance", () => send("island:toggle"));

app.on("before-quit", () => {
  disposeUpdater();
  globalShortcut.unregisterAll();

  if (powerTimer) clearInterval(powerTimer);
  if (media) media.dispose();
  if (wallpaper) wallpaper.dispose();
  if (notifs) notifs.dispose();
  if (calendar) calendar.dispose();
  if (settings) settings.flush();
  if (tray) tray.destroy();
});

// A tray app: closing windows must not quit it.
app.on("window-all-closed", () => {});


