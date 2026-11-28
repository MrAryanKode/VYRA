# VYRA — Dynamic Island for Windows 11

<p align="center">
  <strong>A little island. A smarter Windows experience.</strong>
</p>

<p align="center">
  A beautiful, intelligent desktop companion inspired by Apple's Dynamic Island — built natively around the Windows 11 experience.
</p>

<p align="center">
  <a href="https://github.com/MrAryanKode/VYRA">
    <img src="https://img.shields.io/badge/VYRA-3.0.0--alpha.4-00D6C9?style=for-the-badge&logo=windows11&logoColor=white" alt="VYRA version">
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white" alt="Windows 11">
  <img src="https://img.shields.io/badge/Electron-37-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
</p>

<p align="center">
  <a href="#-experience">Experience</a> •
  <a href="#-features">Features</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-roadmap">Roadmap</a>
</p>

---

## ◈ Experience

VYRA transforms the top edge of your Windows desktop into a dynamic, context-aware interface.

It expands when something happens, contracts when you don't need it, and adapts its visual identity to your desktop.

**Not another widget. A new way to experience your desktop.**

<p align="center">
  <!-- Replace with an actual recorded demonstration GIF -->
  <img src="docs/media/vyra-demo.gif" width="900" alt="VYRA animated desktop demonstration">
</p>

<p align="center">
  <sub>Replace this demonstration with a real VYRA screen recording before publishing.</sub>
</p>

## ✦ Features

### 01 — Dynamic Island Interface

- Frameless, always-on-top desktop overlay.
- Morphing idle, music and expanded layouts.
- Smooth spring-based transitions.
- Global keyboard shortcut: `Ctrl + Alt + V`.
- Tray icon controls.
- Context-aware event prioritization.

### 02 — Real Music Experience

- Detects actual Windows media sessions.
- Displays track title and artist.
- Album artwork support.
- Playback position and controls.
- Play, pause, next and previous actions.
- Artwork-aware visual presentation.

### 03 — Audio-Reactive Visuals

- Windows loopback audio capture.
- Reactive audio bars.
- Dynamic glow and subtle visual movement.
- Local audio analysis.

Audio analysis is performed locally. VYRA does not record or upload your audio.

### 04 — Intelligent Notifications

- Reads notifications exposed through the Windows notification store.
- Notification title and message previews.
- Application identification.
- Duplicate suppression.
- Notification stacking.
- Notification history.
- Do Not Disturb support.
- Hide-message-text privacy setting.

Supported notifications depend on what Windows records and exposes.

### 05 — Calls and Communication

- Detects supported call notifications.
- Prioritizes call events over ordinary notifications.
- Displays available call information.
- Opens the originating application when possible.

**Current limitation:** Answer and Decline controls are not implemented because the current Windows notification integration does not expose those controls.

### 06 — Calendar and Important Dates

- Calendar integration through an iCal feed.
- Month navigation.
- Today shortcut.
- Selectable dates.
- Event markers.
- Timed and all-day event support.

### 07 — Battery Awareness

- Battery percentage.
- Charging-state detection.
- Estimated remaining time where available.
- Low-battery alerts.
- Charging-related visual states.

### 08 — Quick Tools

Access useful Windows actions directly from the expanded island.

- Volume up and down.
- Brightness up and down on supported displays.
- Windows Settings.
- Wallpaper settings.
- File Explorer.
- Calculator.
- Snipping Tool.

Actions use a restricted IPC bridge rather than allowing the renderer to execute arbitrary shell commands.

---

## ◈ Visual Philosophy

VYRA is designed around a simple principle:

**Technology should feel alive, but never distracting.**

| Design element | Direction |
|---|---|
| Interface | Dark liquid-glass aesthetic |
| Shape language | Rounded, fluid surfaces |
| Motion | Spring-based transitions |
| Typography | Space Grotesk + JetBrains Mono |
| Colour | Wallpaper-adaptive palettes |
| Interaction | Context-aware morphing |
| Feedback | Subtle glow, pulses and movement |

<p align="center">
  <!-- Add actual interface recordings or screenshots here -->
  <img src="docs/media/vyra-expanded.gif" width="850" alt="VYRA expanded interface animation">
</p>

## ◈ Technology Stack

| Technology | Purpose |
|---|---|
| Electron | Windows desktop runtime |
| React 18 | Interface |
| TypeScript | Application logic and type safety |
| Framer Motion | Animation and transitions |
| Vite | Frontend build system |
| Node.js | Desktop services |
| PowerShell | Windows media integration |
| Windows APIs | Battery and system integrations |

### Architecture

```text
VYRA
│
├── Electron Main Process
│   ├── Window management
│   ├── System integrations
│   ├── IPC handlers
│   └── Application lifecycle
│
├── Secure Preload Bridge
│   └── Restricted renderer APIs
│
├── React Renderer
│   ├── Dynamic Island
│   ├── Music interface
│   ├── Notification interface
│   ├── Calendar
│   └── Quick Tools
│
├── Services
│   ├── Media
│   ├── Notifications
│   ├── Calendar
│   ├── Wallpaper
│   ├── Settings
│   └── Logging
│
└── Windows Helpers
    └── PowerShell integrations
```

---

## ◈ Installation

**Current release status:** VYRA is in alpha development. A verified, signed public installer is not yet available.

### Requirements

- Windows 11.
- Node.js 20 or newer.
- npm.
- Git.

### Run from source

Clone the repository:

```powershell
git clone https://github.com/MrAryanKode/VYRA.git
cd VYRA
```

Install dependencies:

```powershell
npm install
```

Run the tests:

```powershell
npm test
```

Start the development environment:

```powershell
npm run dev
```

Build the production frontend:

```powershell
npm run build
```

Launch the production Electron application:

```powershell
npm start
```

Build the Windows installer:

```powershell
npm run dist
```

The installer output is configured to go into:

```text
release/
```

Note: Packaging and launching the unsigned executable can be restricted by Windows Smart App Control or other application-control policies. A successful local development build does not guarantee that Windows will permit an unsigned distributable.

---

## ◈ Privacy and Security

VYRA is designed as a local-first desktop application.

- Media information is processed locally.
- Audio analysis is local.
- Notification information is read from the local Windows notification store.
- Calendar integration uses the iCal address configured by the user.
- Renderer access to native operations is restricted through an IPC bridge.
- No arbitrary shell execution is exposed to the renderer.

### Notification implementation

The current implementation reads Windows' notification database (`wpndatabase.db`) rather than using the official packaged-app notification listener.

This has limitations:

- The database structure is undocumented.
- Windows updates may change its layout.
- Only notifications recorded by Windows can be displayed.
- Notification visibility depends on Windows notification settings.

VYRA does not claim that every notification from every application will always be available.

---

## ◈ Current Development Status

VYRA is actively evolving. The following reflects the current alpha project scope.

| Feature | Status |
|---|---|
| Dynamic Island interface | Implemented |
| Music session integration | Implemented |
| Audio-reactive visuals | Implemented |
| Notification previews | Implemented |
| Notification history | Implemented |
| Call notification detection | Implemented |
| Calendar integration | Implemented |
| Battery monitoring | Implemented |
| Wallpaper-adaptive colours | Implemented |
| Quick Tools | Implemented |
| Drag-to-reposition | Planned |
| Pin and auto-hide controls | Planned |
| Browser download integration | Planned |
| Direct Gmail/Outlook inbox access | Planned |
| Automatic updates | Planned |
| Signed public installer | In progress |

Feature availability may vary with Windows configuration and supported hardware.

---

## ◈ Roadmap

### Phase 1 — Core Experience
- Dynamic Island window.
- Music integration.
- Notification system.
- Wallpaper-adaptive theme engine.

### Phase 2 — Desktop Intelligence
- Quick Tools.
- Calendar.
- Battery awareness.
- Improved event prioritization.

### Phase 3 — Personalization
- Drag and reposition.
- Pin and auto-hide.
- More customization.
- Improved desktop integration.

### Phase 4 — Distribution
- Reproducible production builds.
- Open-source code-signing application.
- Signed Windows installer.
- GitHub Releases automation.
- Automatic update infrastructure.

### Phase 5 — Ecosystem
- Browser download integration.
- Additional desktop integrations.
- Extended notification support.
- More intelligent contextual interactions.

---

## ◈ Contributing

Contributions, bug reports and feature suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make a focused change.
4. Run the tests.
5. Submit a pull request with a clear explanation.

Please avoid committing secrets, API credentials, personal calendar URLs or private notification data.

---

## ◈ License

The project currently declares the MIT license in `package.json`. The actual `LICENSE` file still needs to be added to the repository before the project is represented as fully MIT-licensed.

---

<p align="center">
  <strong>VYRA</strong>
  <br>
  <sub>Make your desktop feel alive.</sub>
  <br><br>
  Built by <a href="https://github.com/MrAryanKode">MrAryanKode</a>
  <br><br>
  <a href="https://github.com/MrAryanKode/VYRA">GitHub Repository</a>
</p>