# Travan UAV Sim v2.0 — Deployment Guide

## ─── QUICKEST METHOD: Open in browser ───────────────────────

```
1. Open Command Prompt (Win) or Terminal (Mac/Linux)
2. cd into the travan folder
3. npm install
4. npm run dev
5. Open http://localhost:5173 in Chrome / Edge / Firefox
```

---

## ─── DESKTOP APP (Electron window) ─────────────────────────

### Windows
Double-click:  `launch-windows.bat`

That's it. The script installs deps on first run, then opens the app.

### macOS / Linux
```bash
cd travan
./launch.sh
```

### Manual (any platform)
```bash
cd travan
npm install
npm run electron:dev
```

---

## ─── BUILD A STANDALONE INSTALLER ──────────────────────────

Creates a file users can install WITHOUT needing Node.js.

```bash
cd travan
npm install
npm run electron:build
```

| Platform | Output file location |
|----------|---------------------|
| Windows  | `dist-electron\Travan UAV Sim Setup 2.0.0.exe` |
| macOS    | `dist-electron/Travan UAV Sim-2.0.0.dmg`       |
| Linux    | `dist-electron/Travan UAV Sim-2.0.0.AppImage`  |

---

## ─── ABOUT THE npm install WARNINGS ────────────────────────

Running `npm install` will show deprecation warnings like:
  - `inflight@0.1.0`
  - `glob@7.x`
  - `boolean@3.2.0`

**These are NORMAL and do NOT affect the app.**
They come from Electron Builder's internal toolchain, NOT your app code.
The `overrides` section in `package.json` forces the newest safe versions
of all transitive dependencies.

The app compiles and runs correctly despite these messages.

---

## ─── NODE VERSION ───────────────────────────────────────────

Compatible: Node.js v20.x (tested on v20.20.2)
npm:        v10.x (tested on v10.8.2)

Check yours: `node --version`  and  `npm --version`

---

## ─── TROUBLESHOOTING ────────────────────────────────────────

**"Cannot find module" error after install**
→ Delete `node_modules` and run `npm install` again

**Electron window is blank / white**
→ Make sure you used `npm run electron:dev` (not just `electron .`)
→ This starts Vite first, then Electron connects to it

**Port 5173 already in use**
→ Run `npm run dev -- --port 5174` then edit `electron/main.cjs` to match

**PDF export does nothing in browser mode**
→ In browser mode the PDF downloads automatically — check your Downloads folder

**Build fails: "cannot find icon"**
→ Icons are optional for development. Remove win/mac/linux icon lines from
  `package.json > build > win/mac/linux` if icons are not present

