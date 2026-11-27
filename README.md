# VYRA 3.0 (phase 1): Dynamic Island for Windows 11

A frameless, always-on-top black-glass pill at the top centre of your screen. It morphs between idle,
music and expanded views, shows the **real** track playing on your PC, and tints itself from your wallpaper.

This is phase 1 of the master prompt. It is a clean foundation, not the finished product. See "Status" below.

## Install and run (PowerShell)

```powershell
# 1. Node.js 20+ is required: https://nodejs.org
node -v

# 2. From the project folder
cd C:\path\to\vyra
npm install

# 3. Run the unit tests (state machine, spring profiles, colour engine)
npm test

# 4. Develop (Vite + Electron)
npm run dev

# 5. Production build and Windows installer (output in .\release)
npm run dist
```

Open or close the island: **Ctrl + Alt + V**, click the pill, or the tray icon menu. Quit from the tray icon.

## Put it on your GitHub

Create an empty repository on github.com first (no README), then:

```powershell
cd C:\path\to\vyra
git init
git add .
git commit -m "VYRA 3.0 phase 1"
git branch -M main
git remote add origin https://github.com/<your-username>/vyra.git
git push -u origin main
```

## Status (honest)

Nothing below has been run on a real Windows PC by me. The logic is unit-tested; the Windows-specific parts need your first run.

| Area | State |
| --- | --- |
| Music (title, artist, artwork, position, play/pause/next/prev) | Rebuilt. The first version froze on start; the cause is fixed and the app now shows why if the helper fails. |
| Audio-reactive bars, glow and gentle swell from real system audio | Built using Windows loopback. Local analysis only, nothing recorded or sent. |
| Notifications, messages, emails | Built. Reads the toasts Windows shows from WhatsApp, Teams, Outlook, Discord, Telegram, Windows and others. |
| Calls | Detected from the call toast. **Answer and Decline are not possible** (Windows gives no control). "Open" launches the app. |
| Important dates and reminders | Built. Paste your Google/Outlook calendar's secret iCal address in Settings. |
| Do Not Disturb, hide message text, history, duplicate suppression, stacking | Built. |
| Battery (percent, charging, time left, low-battery alert) | Built from the Windows battery API. |
| Artwork-adaptive colours on top of wallpaper colours | Built. |
| Volume, brightness, hardware monitoring, quick actions | **Not built yet.** |
| Downloads | **Not built yet.** Electron cannot see Chrome or Edge downloads; a browser extension is needed. |
| Drag, pin, auto-hide | **Not built yet.** |
| Direct inbox access (Gmail/Outlook accounts) | **Not built.** Email shows up only when the mail app raises a Windows notification. |

## How notifications work, and their limits

Windows only lets packaged apps use its official notification listener. VYRA instead reads Windows' own notification
store (`wpndatabase.db`) after every change to it. It works without any permission prompt, but:

- The store layout is undocumented and could change with a Windows update. If it does, the island says so.
- Only notifications Windows actually records can appear. Turn on notification banners for each app in
  Windows Settings > System > Notifications.
- Messages are read locally and never leave your PC.

Test it end to end by pasting this in PowerShell:

```powershell
$x = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$x.GetElementsByTagName('text')[0].AppendChild($x.CreateTextNode('VYRA test')) | Out-Null
$x.GetElementsByTagName('text')[1].AppendChild($x.CreateTextNode('If you see this on the island, notifications work.')) | Out-Null
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe').Show([Windows.UI.Notifications.ToastNotification]::new($x))
```

## Troubleshooting

Logs are in `%APPDATA%\vyra\logs` (or `%APPDATA%\VYRA\logs` for the installed app): `media.log`, `notifications.log`, `calendar.log`.

- *Island says "Nothing playing" while music plays*: open `media.log`. A line starting `< {"type":"session"` means the helper
  works. No lines means PowerShell did not start; the island also shows a message after 12 seconds.
- *Notifications never appear*: check `notifications.log` for `read failed`. Make sure Windows shows banners for that app.
- *Bars look idle while music plays*: system-audio capture could not start. Click the island once to retry.
- *Calendar shows a problem*: use Google Calendar > Settings > your calendar > "Secret address in iCal format".
- Shortcut does nothing: another app owns Ctrl + Alt + V. Change `shortcut` in `settings.json`.

## Project layout

```
electron/   main process, secure preload bridge, settings, media, notifications, calendar, wallpaper, PowerShell helper
src/island/ state machine, layout boxes, spring profiles, island component and views
src/theme/  wallpaper palette extraction and theme hook
tests/      unit tests (npm test)
```


## Quick tools (VYRA Phase 2 enhancement)
Open the island, then use the three-dot Quick tools control in the expanded header.

Available Windows actions:
- Volume up / down: sends the native Windows media-volume key.
- Brightness up / down: uses the WMI monitor brightness interface (supported internal panels; some external displays do not expose it).
- Windows Settings: opens Windows Settings.
- Change wallpaper: opens Settings > Personalization > Background so the user can choose a wallpaper.
- File Explorer, Calculator and Snipping Tool: launches the corresponding Windows utility.

Actions are exposed through a strict allow-listed IPC bridge. The renderer cannot execute arbitrary shell commands. If brightness is unsupported, VYRA displays an explanation instead of pretending the action succeeded.

New notification and call events trigger a stronger two-pulse rim flash and brief brightness response. Notification capture itself continues to use the existing Windows notification-store watcher.


## Phase 4 fixes (3.0.0-alpha.3)

- Added a real month calendar with previous/next navigation, Today shortcut, selectable dates, and event markers from the connected iCal feed.
- Expanded the native overlay window to fit the calendar and tools panels.
- Made Quick Tools grid independently scrollable so every action remains reachable.
- Improved Apple Music/iTunes artwork matching for YouTube topic-channel artist names while still requiring an exact track-title match.
