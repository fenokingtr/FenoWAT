<div align="center">
  <h1>FenoWAT <kbd>v2.0</kbd></h1>
  <p><strong>Modern Cross-Platform Web Administration Center</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Node.js-18+-111114?style=for-the-badge&labelColor=17171c&logo=nodedotjs&logoColor=e11d48" alt="Node.js 18+" />
    <img src="https://img.shields.io/badge/React-19-111114?style=for-the-badge&labelColor=17171c&logo=react&logoColor=f4f4f6" alt="React 19" />
    <img src="https://img.shields.io/badge/Express-5-111114?style=for-the-badge&labelColor=17171c&logo=express&logoColor=f4f4f6" alt="Express 5" />
    <img src="https://img.shields.io/badge/Socket.io-4-111114?style=for-the-badge&labelColor=17171c&logo=socketdotio&logoColor=f4f4f6" alt="Socket.io 4" />
    <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-111114?style=for-the-badge&labelColor=17171c&logo=tailwindcss&logoColor=f4f4f6" alt="Tailwind CSS v4" />
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-e11d48?style=for-the-badge&labelColor=111114" alt="License" />
    </a>
  </p>
</div>

---

**FenoWAT (Web Administration Tool)** is a modular, self-hosted remote administration center that lets you monitor and securely manage **Windows, Linux, and macOS** machines in real time from any desktop or mobile browser (including Android/iOS PWA).

Built on a layered **Node.js (Express 5 + Socket.io 4)** backend and an **Obsidian & Crimson** frontend powered by **React 19 + Vite + Tailwind CSS v4**, FenoWAT runs with a single command and requires **zero native C++ compilation**.

---

## Highlights

### Design & User Experience
- **Obsidian & Crimson Design System**: Dark and Light theme switching, high-contrast typography (`Plus Jakarta Sans` + `JetBrains Mono`), and zero visual clutter.
- **4 Switchable Workspace Layouts** (persisted in browser storage):
  1. **App Shell (Default)**: Collapsible desktop sidebar + live top telemetry bar; mobile bottom navigation with full-module drawer.
  2. **Bento Grid**: All modules on a single view with quick-jump navigation and one-click expand focus.
  3. **Top Tabs**: Full horizontal workspace without a left sidebar.
  4. **Split Workspace**: Live telemetry and smart terminal pinned on the left while switching tools on the right.
- **Bilingual UI (TR / EN)**: Instant one-click language switch between Turkish and English.
- **Quick Command Palette (`Ctrl+K`)**: Jump across modules, themes, layouts, and security modes from the keyboard.
- **Full PWA & Mobile Optimization**: `manifest.json`, custom SVG app icons, offline-aware Service Worker, in-app QR link sharing modal, and **Low Bandwidth Mode**.

### Security & Access Control
- **PIN / Password + HMAC-SHA256 Sessions**: Configure a static password in `.env` or leave it blank to auto-generate a cryptographic 8-character PIN on every startup.
- **One-Time QR Login Token**: Console and in-app QR codes carry a 5–15 minute single-use token — scan from your phone for instant passwordless sign-in, immediately invalidated upon use.
- **Read-Only vs. Full Control Mode**: Enforced server-side; in Read-Only mode, all command execution, file mutations, process termination, and power actions are blocked with HTTP 403 / Socket guards.
- **Persistent Audit Log & Session Control**: Login attempts, terminal commands, file actions, and security changes are recorded to `data/audit.json`, filterable in-app, and exportable as JSON.
- **Hardened Input & Execution**: Login rate-limiting against brute-force attacks, `Helmet` security headers, `execFile` injection protection, `FENOWAT_FILE_ROOT` directory sandboxing (path traversal defense), and double confirmation for high-risk actions.

### Administration Modules
1. **Overview**: Live CPU/RAM/Network/Disk KPI cards, mini sparklines, disk usage breakdown, and recent audit events.
2. **Live System Telemetry**: Pausable real-time SVG time-series charts (overall & per-core CPU, RAM & Swap, Network Rx/Tx, Disk Read/Write, CPU temperature), selectable refresh interval, and configurable alert thresholds.
3. **System & Hardware Inventory**: General, Hardware (Motherboard, BIOS, GPU, Display, Battery), Storage, Network Interfaces, and Cache details.
4. **Smart Streaming Terminal**: Zero-native-build (`child_process.spawn`) multi-tab terminal with persistent `cd` directory tracking, ANSI color rendering, running process interruption (`Ctrl+C`), command history (`↑`/`↓`), saved quick macros, and dangerous-command warnings.
5. **Full-Featured File Explorer**: Breadcrumb navigation, search & sort, drag-and-drop multi-file upload, one-click download, image/text/code preview, built-in text editor, directory creation, rename, and delete.
6. **Screenshot & Live Preview**: Multi-monitor selection, PNG/JPEG format, auto-refresh live preview, fullscreen zoom, and download (gracefully informs on headless Linux servers).
7. **Process Manager & System Services**: Searchable process table sortable by CPU/RAM/PID with confirmed kill actions, plus cross-platform system services viewer.
8. **Network Monitor & Diagnostics**: Local network device discovery (ARP), active connections and open ports, interactive Ping utility, and built-in TCP Port Scanner.
9. **Cross-Platform System Tools**:
   - **System Logs**: Linux (`journalctl`/syslog), Windows (Event Log), and macOS (Unified Log) viewer.
   - **Environment Variables**: Searchable table with automatic masking for sensitive keys and one-click reveal.
   - **Power & Session Controls**: Lock screen, sleep, restart, and shutdown (protected by double typed confirmation).
   - **Windows Registry Explorer**: Structured registry reading and quick shortcuts on Windows hosts.
10. **Clipboard Sync**: One-tap text copy/push between your phone and target machine.
11. **Scheduled Tasks (Cron)**: Create persistent cron jobs, toggle active state, trigger on demand, and inspect run history.
12. **Security & Audit Console**: Security mode toggle, live alert thresholds, active session revocation, and audit log export.

---

## Architecture

```text
FenoWAT/
├── server.js                     # Entrypoint (auto-builds dist/ if missing, prints QR + PIN)
├── .env.example                  # Sample environment configuration
├── package.json                  # Scripts: start, dev, build, test
├── src/                          # Modular Node.js Backend
│   ├── app.js                    # Express + HTTP/HTTPS + Socket.io app factory
│   ├── config/index.js           # .env loader & automatic PIN generator
│   ├── store/jsonStore.js        # Atomic local JSON persistence (data/)
│   ├── security/                 # HMAC auth, one-time QR, middleware, input validators
│   ├── services/                 # system, process, file, terminal, screenshot, network, tools, clipboard, scheduler
│   ├── routes/api.js             # Protected REST API endpoints
│   └── sockets/index.js          # Authenticated live telemetry & streaming terminal
├── client/                       # React 19 + Vite + Tailwind CSS v4 Frontend
│   ├── public/                   # PWA manifest.json, sw.js, SVG icons
│   └── src/
│       ├── i18n/                 # TR / EN localization dictionaries
│       ├── context/              # AppContext & SocketContext
│       └── components/           # Login, 4 Layouts, UI primitives & 12 Admin Modules
└── tests/                        # Unit & integration tests (node --test)
```

---

## Quick Start

### Prerequisites
- **Node.js v18+** (v20 or v22 recommended)
- **npm**

### Install & Run
```bash
git clone https://github.com/fenokingtr/FenoWAT.git
cd FenoWAT
npm install
npm start
```

> On first launch, `npm start` automatically builds the React frontend if `dist/` is missing, starts the server, and prints your **Access PIN**, **LAN URLs**, and **one-tap mobile QR code** in the terminal.

### Development Mode (Backend + Vite HMR)
```bash
npm run dev
```

### Production Build & Tests
```bash
npm run build   # Build production frontend bundle (dist/)
npm test        # Run security, persistence, and API/Socket.io integration tests
```

---

## Configuration (`.env`)

Copy `.env.example` to `.env` to customize settings:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Server listening port |
| `HOST` | `0.0.0.0` | Network interface to bind |
| `FENOWAT_PASSWORD` | *(auto PIN)* | Static access password or PIN |
| `FENOWAT_SESSION_SECRET` | *(random)* | HMAC-SHA256 session signing key |
| `FENOWAT_READONLY` | `false` | Start server in Read-Only monitoring mode when `true` |
| `FENOWAT_FILE_ROOT` | *(none)* | Restrict File Explorer and Terminal to a specific root path |
| `FENOWAT_MAX_UPLOAD_MB` | `50` | Maximum file upload size in MB |
| `HTTPS_CERT` / `HTTPS_KEY` | *(none)* | Optional TLS/HTTPS certificate file paths |

---

## Disclaimer

This software is intended solely for managing your own systems or systems for which you have explicit authorization, as well as educational purposes. Unauthorized use against third-party systems is illegal.

## License

MIT License — see [LICENSE](./LICENSE) for details.

---

<div align="center">
  <sub>Built by <a href="https://github.com/fenokingtr"><strong>Bedrettin Kökcü (FenoKingTR)</strong></a> · <a href="https://fenokingtr.xyz">fenokingtr.xyz</a></sub>
</div>
