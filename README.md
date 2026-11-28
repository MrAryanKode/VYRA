 <div align="center">

<!-- ANIMATED HERO -->
<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=230&color=0:050816,35:101B3D,70:075985,100:06B6D4&text=VYRA&fontColor=FFFFFF&fontSize=90&fontAlignY=42&desc=THE%20DYNAMIC%20ISLAND%20FOR%20WINDOWS&descAlignY=64&animation=fadeIn&stroke=38BDF8&strokeWidth=1" />

<img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=500&size=19&duration=2800&pause=900&color=67E8F9&center=true&vCenter=true&width=650&lines=A+little+island.+A+smarter+Windows+experience.;Your+desktop%2C+reimagined.;Beautiful+interactions.+Useful+intelligence.;Meet+VYRA." alt="Animated typing introduction" />

<br/>

**A smarter layer for your Windows desktop.**

Inspired by the interaction philosophy of Apple's Dynamic Island, VYRA transforms the top edge of Windows 11 into an elegant, context-aware desktop companion.

<br/>

<a href="https://github.com/MrAryanKode/VYRA">
<img src="https://img.shields.io/badge/PROJECT-VYRA-06B6D4?style=for-the-badge&logo=windows&logoColor=white" />
</a>
<img src="https://img.shields.io/badge/VERSION-3.0.0--ALPHA.4-8B5CF6?style=for-the-badge" />
<img src="https://img.shields.io/badge/PLATFORM-WINDOWS%2011-0EA5E9?style=for-the-badge&logo=windows11&logoColor=white" />
<img src="https://img.shields.io/badge/LICENSE-MIT-10B981?style=for-the-badge" />

<br/><br/>

<a href="#-experience">Experience</a> •
<a href="#-features">Features</a> •
<a href="#-technology">Technology</a> •
<a href="#-installation">Installation</a> •
<a href="#-roadmap">Roadmap</a>

<br/>

<img width="100%" src="https://capsule-render.vercel.app/api?type=rect&height=2&color=0:06B6D4,50:8B5CF6,100:06B6D4" />

</div>

## ◈ EXPERIENCE

<div align="center">

### Not another widget.
### A new way to experience your desktop.

</div>

VYRA is a Windows desktop application built around one simple idea:

**Your desktop should respond to what you're doing.**

Instead of adding another ordinary widget, VYRA creates a compact, intelligent interface that expands when you need it and gets out of your way when you don't.

- Minimal when idle.
- Informative when something happens.
- Interactive when you need control.
- Beautiful throughout.

## ✦ FEATURES

<table>
<tr>
<td width="50%">

### ◉ Dynamic Island

- Compact floating interface
- Expandable interaction surface
- Animated state transitions
- Always-on-top experience

</td>
<td width="50%">

### ♪ Media Experience

- Active media information
- Album artwork support
- Music-aware interface
- Audio-reactive visual feedback

</td>
</tr>
<tr>
<td width="50%">

### ◈ Notification Intelligence

- Windows notification integration
- Notification history
- Duplicate suppression
- Notification stacking
- Privacy-conscious message display

</td>
<td width="50%">

### ⚡ Quick Tools

- Volume controls
- Brightness controls
- Windows Settings shortcuts
- File Explorer
- Calculator
- Snipping Tool

</td>
</tr>
<tr>
<td width="50%">

### ◷ Calendar

- Interactive monthly calendar
- Event markers
- Calendar navigation
- iCal integration

</td>
<td width="50%">

### ◐ Desktop Awareness

- Battery status
- Wallpaper-adaptive colors
- Do Not Disturb
- Call notification detection

</td>
</tr>
</table>

## ◈ THE VISUAL PHILOSOPHY

<div align="center">

**LIQUID GLASS · MINIMALISM · MOTION · INTELLIGENCE**

<img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&size=17&duration=2400&pause=700&color=A78BFA&center=true&vCenter=true&width=520&lines=Every+pixel+has+a+purpose.;Every+transition+has+a+reason.;Every+interaction+should+feel+natural." />

</div>

VYRA aims to combine:

- A dark, elegant visual language.
- Smooth and meaningful motion.
- Context-aware information.
- A compact desktop footprint.
- Native Windows utility integrations.

## ⚙ TECHNOLOGY

<div align="center">

<img src="https://skillicons.dev/icons?i=electron,react,ts,js,vite,nodejs,html,css,powershell&theme=dark" />

<br/><br/>

| Layer | Technology |
|:---|:---|
| Desktop runtime | Electron |
| User interface | React |
| Language | TypeScript |
| Build system | Vite |
| Animation | Framer Motion |
| Windows integration | PowerShell and Electron IPC |
| Testing | Node.js test runner and TypeScript |

</div>

## ⌘ ARCHITECTURE

```mermaid
flowchart TD
    A["VYRA Desktop Application"] --> B["Electron Main Process"]
    A --> C["React User Interface"]

    C --> D["Framer Motion"]
    C --> E["Preload Bridge"]

    E --> F["Secure IPC"]
    F --> B

    B --> G["Windows Integrations"]
    B --> H["Media Service"]
    B --> I["Notification Service"]
    B --> J["Calendar Service"]
    B --> K["Settings and Wallpaper"]

    G --> L["Windows 11"]
```

## 🚀 INSTALLATION

### Requirements

- Windows 11
- Node.js 20 or newer
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/MrAryanKode/VYRA.git
```

### 2. Enter the project

```bash
cd VYRA
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start development

```bash
npm run dev
```

### 5. Build the application

```bash
npm run build
```

### 6. Run tests

```bash
npm test
```

### 7. Start the production application

```bash
npm start
```

## ⌨ KEYBOARD SHORTCUTS

| Shortcut | Action |
|:---|:---|
| `Ctrl + Alt + V` | Toggle VYRA |

## 🗺 ROADMAP

VYRA is under active development. The roadmap separates implemented functionality from planned improvements.

- [x] Electron desktop foundation
- [x] Dynamic Island interface
- [x] Expandable interface
- [x] Media information integration
- [x] Notification integration
- [x] Notification history
- [x] Battery information
- [x] Calendar interface
- [x] Quick tools
- [x] Wallpaper-adaptive colors
- [ ] Download progress integration
- [ ] Drag-to-reposition and pinning
- [ ] Advanced auto-hide behavior
- [ ] Deeper Windows integration
- [ ] Publicly distributed signed installer

## 🔒 PRIVACY & SECURITY

VYRA is designed as a local desktop application.

- No account is required for core functionality.
- Application settings are stored locally.
- Notification handling uses Windows notification data.
- Sensitive notification content can be hidden.
- Electron IPC is used to separate renderer and main-process responsibilities.

Some Windows integrations depend on operating-system behavior and permissions. See the source code for implementation details and limitations.

## 🧪 PROJECT STATUS

<div align="center">

<img src="https://img.shields.io/badge/STATUS-ACTIVE%20DEVELOPMENT-06B6D4?style=for-the-badge&logo=github" />
<img src="https://img.shields.io/badge/RELEASE-PRE--RELEASE-8B5CF6?style=for-the-badge" />

**VYRA 3.0.0-alpha.4**

</div>

VYRA is currently an alpha project. Some integrations and distribution features are still being developed. Not every planned feature is available in the current release.

## 🤝 CONTRIBUTING

Contributions, bug reports, ideas, and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your implementation.
5. Open a pull request.

```bash
git checkout -b feature/your-feature
git add .
git commit -m "feat: add your feature"
git push origin feature/your-feature
```

## ◈ THE VISION

<div align="center">

### Windows deserves a better interaction layer.

VYRA is an experiment in making everyday desktop interactions feel more natural, intelligent, and beautiful.

**Small interface. Big possibilities.**

<br/>

<a href="https://github.com/MrAryanKode/VYRA">
<img src="https://img.shields.io/badge/EXPLORE%20VYRA-06B6D4?style=for-the-badge&logo=github&logoColor=white" />
</a>

<br/><br/>

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=130&section=footer&color=0:06B6D4,50:101B3D,100:050816" />

<sub>Designed and developed with curiosity by <a href="https://github.com/MrAryanKode">Aryan Gupta</a>.</sub>

</div>