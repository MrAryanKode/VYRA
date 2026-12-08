# PULSORA

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=700&size=42&duration=2500&pause=800&color=8B5CF6&center=true&vCenter=true&width=700&height=80&lines=PULSORA;Your+Desktop%2C+Reimagined.;A+Dynamic+Island+for+Windows." alt="PULSORA animated title" />

### A smarter, more beautiful way to experience Windows.

**An elegant, animated desktop companion inspired by the idea of Dynamic Island — bringing your music, notifications, calls, and system controls together in one intelligent interface.**

<br/>

[![Latest Release](https://img.shields.io/badge/Latest%20Preview-3.0.0--alpha.5-8B5CF6?style=for-the-badge&logo=github)](https://github.com/MrAryanKode/VYRA/releases/tag/v3.0.0-alpha.5)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D4?style=for-the-badge&logo=windows&logoColor=white)](#)
[![Electron](https://img.shields.io/badge/Electron-Desktop%20App-47848F?style=for-the-badge&logo=electron&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-Powered-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#)
[![License](https://img.shields.io/badge/License-See%20Repository-lightgrey?style=for-the-badge)](#)

<br/>

**[⬇ Download for Windows](https://github.com/MrAryanKode/VYRA/releases/tag/v3.0.0-alpha.5) · [Explore Features](#-features) · [Installation](#-getting-started) · [Architecture](#-architecture) · [Roadmap](#-roadmap)**

</div>

---

## ⬇ Latest Windows Preview

<div align="center">

### PULSORA 3.0.0 Alpha 5

**Notification Center Update · Windows x64 · Portable ZIP**

[![Download](https://img.shields.io/badge/Download-Windows%20x64%20ZIP-8B5CF6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/MrAryanKode/VYRA/releases/tag/v3.0.0-alpha.5)

[View release notes and download](https://github.com/MrAryanKode/VYRA/releases/tag/v3.0.0-alpha.5)

</div>

### What's new in Alpha 5

- Search notification history by app, title, and message.
- Filter notifications by category: messages, email, calls, reminders, and system.
- Group notification history by application.
- Access the existing Focus / Do Not Disturb setting from the Notification Center.
- Browse up to 30 recent in-memory notifications in a scrollable history.
- Update app icons asynchronously in notification history and active notification cards.
- Refined Notification Center styling, transitions, and reduced-motion handling.
- Includes media-seeking responsiveness improvements.

### Download and safety notes

1. Download `PULSORA-3.0.0-alpha.5-Windows-x64.zip` from the release page.
2. Extract the ZIP to a folder.
3. Launch `VYRA.exe` from the extracted folder.

> **Preview build:** This is an unsigned, pre-release portable package, not a Windows installer. Windows security features may warn about or block unsigned applications. Do not bypass Windows security controls to run it. The notification history in this version is held in memory and is limited to 30 recent entries; it is not persisted across restarts.

**SHA-256**

```text
D4957D2D6ED64AF07C06A4A6C87E837D1234276365D220F5CA952F5A3C5FA55F
```

---

## 🖼️ Screenshots

Explore the PULSORA interface through these genuine captures from the Windows application.

<div align="center">

### Music Player

<img src="docs/01-music-player.png" alt="PULSORA music player showing album artwork, track information, progress and playback controls" width="720" />

### Calendar & Notification History

<img src="docs/02-calendar-notifications.png" alt="PULSORA calendar with recent notification history" width="560" />

### Quick Tools

<img src="docs/03-quick-tools.png" alt="PULSORA quick tools for volume, brightness and Windows controls" width="560" />

### Settings & Personalization

<img src="docs/04-settings.png" alt="PULSORA settings for glass intensity, colors, Do Not Disturb, privacy and startup" width="560" />

</div>

## ✨ The Experience

PULSORA transforms the traditional desktop experience into something more expressive, interactive, and intuitive.

Instead of switching between windows to check what's happening, PULSORA brings important desktop activity into a beautifully animated interface.

- 🎵 See what's playing.
- 🔔 Stay informed about notifications.
- 📞 Get an interactive interface for incoming calls.
- ⚡ Access essential system controls.
- 🎨 Experience adaptive visual styling.
- 🖥️ Keep everything accessible while working.

> **Less interruption. More interaction. A desktop that feels alive.**

---

## 🎬 Features

### 01 — Dynamic Island Interface

An intelligent desktop overlay designed to respond to your activity.

- Smooth expanding and collapsing animations.
- Context-aware interface transitions.
- Animated notification and activity states.
- Interactive expanded views.
- Different layouts for different activity types.

### 02 — Music & Media Experience

Bring your media experience directly to your desktop.

- Currently playing media information.
- Track and playback state awareness.
- Music-responsive interface states.
- Media controls and contextual display.
- Responsive seeking interaction.

### 03 — Smart Notifications & Notification Center

Keep important information visible without constantly switching applications.

- Windows notification integration.
- Notification title and content previews.
- Application identification and app icons.
- Searchable notification history.
- Category filters for messages, email, calls, reminders, and system notifications.
- Optional grouping by application.
- Focus / Do Not Disturb control.
- Duplicate protection and asynchronous app-icon updates.
- Up to 30 recent notifications held in memory.

### 04 — Incoming Call Experience

A dedicated interface for incoming call activity.

- Animated call presentation.
- Call-priority interface behavior.
- Call events take priority over ordinary notifications.

### 05 — System Controls

Essential desktop controls, accessible from one place.

- Volume controls.
- Brightness controls.
- Battery information.
- Quick system interactions.

### 06 — Adaptive Visual Intelligence

PULSORA is designed to feel at home with your desktop.

- Wallpaper-aware color adaptation.
- Dynamic color palettes.
- Dark, glass-inspired visual language.
- Smooth transitions and motion effects.

### 07 — Calendar & Productivity

Useful information without unnecessary clutter.

- Calendar interface.
- Event-oriented views.
- Quick access to relevant information.

---

## 💎 Designed to Feel Different

<div align="center">

| Experience | PULSORA |
|:---|:---|
| Interface | Dynamic desktop overlay |
| Visual language | Dark Liquid Glass |
| Motion | Smooth, spring-based transitions |
| Interaction | Context-aware |
| Media | Playback-aware |
| Notifications | Windows integration |
| Customization | Adaptive color experience |
| Platform | Windows 10 / Windows 11 |

</div>

---

## 🧠 How It Works

PULSORA combines a modern frontend with native desktop capabilities.

```mermaid
flowchart TD
    A["Windows Operating System"] --> B["Electron Main Process"]
    B --> C["Native System Services"]
    C --> D["Media Detection"]
    C --> E["Notification Monitoring"]
    C --> F["Power & System Controls"]
    C --> G["Calendar Services"]
    D --> H["Application State"]
    E --> H
    F --> H
    G --> H
    H --> I["React Interface"]
    I --> J["Framer Motion Animations"]
    J --> K["PULSORA Dynamic Island"]
```

### Architecture Overview

| Layer | Technology | Responsibility |
|---|---|---|
| Desktop runtime | Electron | Native desktop integration |
| User interface | React | Component-based interface |
| Language | TypeScript | Type-safe application logic |
| Styling | CSS | Visual system and glass effects |
| Animations | Framer Motion | Interface transitions and motion |
| Build system | Vite | Frontend development and production builds |
| Testing | Node.js Test Runner | Automated application tests |

---

## 🛠️ Tech Stack

<div align="center">

![Electron](https://img.shields.io/badge/Electron-47848F?style=flat-square&logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?style=flat-square&logo=framer&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)

</div>

---

## 🚀 Getting Started

### Download the preview

For the ready-to-run Windows preview, use the [PULSORA 3.0.0 Alpha 5 release](https://github.com/MrAryanKode/VYRA/releases/tag/v3.0.0-alpha.5). Download the Windows x64 ZIP, extract it, and launch `VYRA.exe`.

This is an unsigned pre-release portable build. It is not an installer, and Windows security features may block it. Do not disable or bypass Windows security protections.

### Build from source

#### Prerequisites

- Windows 10 or Windows 11.
- Node.js and npm.
- Git.

#### 1. Clone the repository

```bash
git clone https://github.com/MrAryanKode/VYRA.git
```

#### 2. Enter the project directory

```bash
cd VYRA
```

#### 3. Install dependencies

```bash
npm install
```

#### 4. Start the development environment

```bash
npm run dev
```

#### 5. Build the production frontend

```bash
npm run build
```

---

## 🧪 Quality & Testing

PULSORA includes automated tests and TypeScript checks.

Run type checking:

```bash
npm run typecheck
```

Run tests:

```bash
npm test
```

Build the production frontend:

```bash
npm run build
```

**Alpha 5 verification:** TypeScript typecheck passed, all 22 automated tests passed, and the Vite production build completed successfully in the development environment used for this release. The Windows installer generation did not complete successfully; the published Windows package is the portable ZIP.

---

## 📁 Project Structure

```text
PULSORA/
│
├── assets/
│
├── electron/
│   ├── helpers/
│   ├── services/
│   ├── main.js
│   └── preload.js
│
├── src/
│   ├── island/
│   │   ├── Cards.tsx
│   │   ├── Island.tsx
│   │   └── Views.tsx
│   │
│   ├── styles.css
│   └── types.ts
│
├── tests/
│
├── electron-builder.store.yml
├── package.json
├── package-lock.json
└── vite.config.ts
```

---

## 🗺️ Roadmap

PULSORA is an evolving desktop experience.

- [x] Dynamic Island foundation
- [x] Animated interface transitions
- [x] Media activity integration
- [x] Windows notification integration
- [x] Searchable notification history
- [x] Notification category filters
- [x] Notification grouping by application
- [x] Focus / Do Not Disturb control
- [x] Adaptive color palettes
- [x] Calendar interface
- [x] System control integration
- [x] Automated test suite
- [x] Microsoft Store package preparation
- [ ] Microsoft Store certification and publication
- [ ] Persistent notification history
- [ ] Further customization options
- [ ] More desktop integrations
- [ ] Continued performance and animation improvements

*Roadmap items may evolve as development progresses.*

---

## 🏪 Microsoft Store

PULSORA has a Microsoft Store submission, but it is not yet publicly available. Store publication remains subject to Microsoft's certification and listing requirements.

**Store ID:** `9P3J46830L1L`

---

## 🤝 Contributing

Contributions, ideas, bug reports, and suggestions are welcome.

If you have an idea that could make PULSORA better:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your changes.
5. Open a pull request with a clear description.

```bash
git checkout -b feature/your-feature
git add .
git commit -m "feat: add your feature"
git push origin feature/your-feature
```

---

## 🐛 Issues & Feedback

Found a bug or have an idea?

Please open an issue in the repository:

**[Report an issue](https://github.com/MrAryanKode/VYRA/issues)**

Include:
- Windows version.
- Steps to reproduce.
- Expected behavior.
- Actual behavior.
- Screenshots or logs, when relevant.

---

## 📜 License

Please refer to the repository's license file for the applicable licensing terms.

---

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=600&size=24&duration=3000&pause=1000&color=8B5CF6&center=true&vCenter=true&width=600&height=45&lines=Your+desktop.+Your+flow.;Make+every+interaction+count.;Welcome+to+PULSORA." alt="PULSORA closing animation" />

### PULSORA

**Your Desktop. Reimagined.**

Built with passion by [Aryan Gupta](https://github.com/MrAryanKode).

<br/>

[![GitHub](https://img.shields.io/badge/GitHub-MrAryanKode-181717?style=for-the-badge&logo=github)](https://github.com/MrAryanKode)
[![Repository](https://img.shields.io/badge/Explore-PULSORA-8B5CF6?style=for-the-badge&logo=github)](https://github.com/MrAryanKode/VYRA)

<sub>Made for a more beautiful Windows experience. ✦</sub>

</div>
