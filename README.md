# Travan UAV Sim v2.0

**A professional UAV aerodynamic simulation platform with live editing, VTOL transition modelling, and PDF report generation.**

---

## 📋 Table of Contents
1. [Requirements](#requirements)
2. [Quick Start (Browser)](#quick-start-browser)
3. [Desktop App via Electron](#desktop-app-via-electron)
4. [Building an Executable (.exe / .dmg / AppImage)](#building-an-executable)
5. [Project Structure](#project-structure)
6. [Feature Overview](#feature-overview)
7. [Updating UAV Data](#updating-uav-data)
8. [Troubleshooting](#troubleshooting)

---

## Requirements

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | **v20.x** (tested v20.20.2) | https://nodejs.org |
| npm | **v10.x** (tested v10.8.2) | Included with Node |

> ⚠️ Do **not** use Node v21+ or v18— the Electron builder requires v20.

---

## Quick Start (Browser)

The fastest way to run — no Electron needed, works in Chrome/Firefox/Edge.

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Open http://localhost:5173 in your browser
```

---

## Desktop App via Electron

Run as a native desktop window with file-save dialogs for PDF and config files.

```bash
# Install dependencies (only needed once)
npm install

# Start Electron in development mode (hot-reload)
npm run electron:dev
```

### Windows users — double-click launcher
```
launch-windows.bat
```
This script checks Node, installs deps if missing, and launches Electron automatically.

### macOS / Linux — shell launcher
```bash
chmod +x launch.sh
./launch.sh
```

---

## Building an Executable

Produces a distributable installer that users can install and run **without Node.js**.

### Windows (.exe installer)
```bash
npm install
npm run electron:build
```
Output: `dist-electron/Travan UAV Sim Setup x.x.x.exe`

### macOS (.dmg)
```bash
npm install
npm run electron:build
```
Output: `dist-electron/Travan UAV Sim-x.x.x.dmg`

### Linux (AppImage)
```bash
npm install
npm run electron:build
```
Output: `dist-electron/Travan UAV Sim-x.x.x.AppImage`

### Pack (unpacked, no installer — faster for testing)
```bash
npm run electron:pack
```

> **Note:** Building for Windows on macOS (or vice-versa) requires `wine` or a CI environment. Use a matching OS for production builds.

---

## Project Structure

```
travan-uav-sim/
│
├── electron/
│   ├── main.cjs          ← Electron main process (Node.js)
│   └── preload.cjs       ← Context bridge (IPC to renderer)
│
├── src/
│   ├── main.jsx          ← React entry point
│   ├── App.jsx           ← Root layout — header, tabs, sidebar
│   ├── index.css         ← Global CSS variables + resets
│   │
│   ├── data/
│   │   └── physics.js    ← ★ ALL aerodynamic calculations
│   │                        Edit this to change UAV parameters or physics
│   │
│   ├── components/
│   │   ├── ui/
│   │   │   └── Primitives.jsx        ← Panel, InputRow, MetricCard, Badge…
│   │   │
│   │   ├── InputSidebar.jsx          ← All editable parameter inputs
│   │   ├── SimulationTab.jsx         ← Live animated flight sim + instruments
│   │   │
│   │   ├── airframe/
│   │   │   └── AirframeTab.jsx       ← 3D views + geometry + compliance
│   │   │
│   │   ├── propulsion/
│   │   │   └── PropulsionTab.jsx     ← Battery, power curves, polar
│   │   │
│   │   ├── vtol/
│   │   │   └── VTOLTab.jsx           ← VTOL config + transition corridor
│   │   │
│   │   └── report/
│   │       └── ReportTab.jsx         ← Preview + PDF export
│   │
├── public/               ← Static assets (icons)
├── index.html            ← Vite entry point
├── vite.config.js        ← Vite + React plugin config
├── package.json          ← Dependencies and scripts
├── launch-windows.bat    ← One-click Windows launcher
└── launch.sh             ← macOS/Linux launcher
```

---

## Feature Overview

### 🎮 Live Simulation Tab
- Animated flight track with battery-drain colour trail
- Artificial horizon (AHI) with pitch/roll
- 6× arc gauges: Airspeed, Altitude, Throttle, Power, Battery, Stall Δ
- Live telemetry: CL, CD, L/D, Lift, Drag, Power, Current
- Real-time altitude profile chart
- ▶ FLY / ■ STOP controls with RAF loop and proper dt integration

### ✈ Airframe Tab
- 5 canvas views: ISO, Top, Front, Side, Auto-rotate
  — All geometry drawn from your actual input parameters
- Geometry results: wing area, span, chord, stab sizes
- Mass budget with pie breakdown
- Compliance checker vs. mission requirements

### ⚡ Propulsion Tab
- Power required curve with min-power annotation
- Current draw curve
- Throttle vs Power/Thrust/Current
- Flight time and range dual-axis chart
- Drag polar (CL vs CD)
- Battery system health bars

### ▲ VTOL Tab
- **Three configs:**
  - **Quadplane** — fixed wing + 4 independent lift rotors
  - **Tiltrotor** — wingtip nacelles that rotate (V-22 style)
  - **Tailsitter** — aircraft hovers nose-up, transitions by pitching forward
- Schematic canvas drawn from your rotor count + diameter inputs
- Hover performance (actuator disk theory): power, current, endurance, disk loading
- Transition corridor: VTOL power + FW power + total as airspeed increases
- Tilt angle and airspeed profiles through transition

### 📄 Report Tab
- Live preview of all results
- **Export PDF** — 2-page professional report including:
  - Mission compliance checklist
  - Full airframe geometry table
  - Aerodynamic performance at cruise
  - Critical speed summary
  - VTOL performance table
  - Weight breakdown
- In Electron: native Save dialog + auto-opens the PDF
- In browser: downloads the PDF file

### 🔧 Input Sidebar
- Every MachUp parameter is directly editable
- Simulation recalculates live as you type
- **Save config** — exports your design as `.json`
- **Load config** — imports a previously saved design
- **Reset** — returns all values to the DMS UAV defaults

---

## Updating UAV Data

All MachUp defaults live in one place:

```
src/data/physics.js  →  export const DEFAULT_UAV = { ... }
```

Change any value there and it becomes the new startup default.

The physics engine functions (`computeAero`, `computeVTOL`, `computeEnvelope`, etc.) are all in the same file. They derive all results mathematically from inputs — no hardcoded lookup tables.

---

## npm Scripts Reference

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server (browser at :5173) |
| `npm run build` | Build React app to `dist/` |
| `npm run preview` | Preview production build at :4173 |
| `npm run electron:dev` | Run Vite + Electron together (dev mode) |
| `npm run electron:build` | Build distributable installer |
| `npm run electron:pack` | Pack without installer (faster testing) |

---

## Troubleshooting

### `electron: command not found` after `npm install`
```bash
npx electron .
# or
./node_modules/.bin/electron .
```

### Blank white screen in Electron
- Make sure Vite is running first (`npm run dev`) before Electron connects
- Or use `npm run electron:dev` which starts both together

### PDF export doesn't open automatically
- The PDF is still saved — check the save dialog location
- On Linux, ensure `xdg-open` is available

### EACCES permission error on Linux AppImage
```bash
chmod +x "Travan UAV Sim-2.0.0.AppImage"
./Travan\ UAV\ Sim-2.0.0.AppImage
```

### Build fails on macOS with "code signing" errors
```bash
# Disable code signing for local builds
CSC_IDENTITY_AUTO_DISCOVERY=false npm run electron:build
```

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 18 |
| Build tool | Vite 5 |
| Desktop shell | Electron 31 |
| Charts | Recharts 2 |
| PDF generation | jsPDF + jsPDF-autoTable |
| Canvas rendering | Native HTML5 Canvas API |
| Installer | electron-builder |

---

*Travan UAV Sim v2.0 — Built for Node.js v20.20.2 / npm v10.8.2*
