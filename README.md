# PULSORA

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=700&size=42&duration=2500&pause=800&color=8B5CF6&center=true&vCenter=true&width=700&height=80&lines=PULSORA;Your+Desktop%2C+Reimagined.;A+Dynamic+Island+for+Windows." alt="PULSORA animated title" />

### A smarter, more beautiful way to experience Windows.

**An elegant, animated desktop companion inspired by the idea of Dynamic Island — bringing your music, notifications, calls, and system controls together in one intelligent interface.**

<br/>

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D4?style=for-the-badge&logo=windows&logoColor=white)](#)
[![Electron](https://img.shields.io/badge/Electron-Desktop%20App-47848F?style=for-the-badge&logo=electron&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-Powered-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#)
[![License](https://img.shields.io/badge/License-See%20Repository-lightgrey?style=for-the-badge)](#)

<br/>

**[Explore Features](#-features) · [Installation](#-getting-started) · [Architecture](#-architecture) · [Roadmap](#-roadmap)**

</div>

---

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

### 03 — Smart Notifications

Keep important information visible without constantly switching applications.

- Windows notification integration.
- Notification title and content previews.
- Application identification.
- Notification history and duplicate protection.
- Context-aware notification presentation.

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

### Prerequisites

Install the following before starting development:

- Windows 10 or Windows 11.
- Node.js and npm.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/MrAryanKode/VYRA.git
```

### 2. Enter the project directory

```bash
cd VYRA
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development environment

```bash
npm run dev
```

### 5. Build for production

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
- [x] Adaptive color palettes
- [x] Calendar interface
- [x] System control integration
- [x] Automated test suite
- [x] Microsoft Store package preparation
- [ ] Microsoft Store certification and publication
- [ ] Further customization options
- [ ] More desktop integrations
- [ ] Continued performance and animation improvements

*Roadmap items may evolve as development progresses.*

---

## 🏪 Microsoft Store

PULSORA has a Microsoft Store submission prepared under its Store identity.

**Store ID:** `9P3J46830L1L`

The submission is subject to Microsoft's certification and publication process.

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