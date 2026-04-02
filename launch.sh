#!/usr/bin/env bash
# Travan UAV Sim — macOS / Linux Launcher
set -euo pipefail

CYAN='\033[0;36m'; GREEN='\033[0;32m'; RED='\033[0;31m'; NC='\033[0m'

echo ""
echo -e "${CYAN} ====================================================="
echo "  TRAVAN UAV SIM v2.0"
echo -e " =====================================================${NC}"
echo ""

# ── Node.js check ─────────────────────────────────────────────
if ! command -v node &>/dev/null; then
    echo -e "${RED}[ERROR] Node.js not found. Install from https://nodejs.org${NC}"
    exit 1
fi
NODE_VER=$(node --version)
NPM_VER=$(npm --version)
echo -e " Node.js  ${GREEN}${NODE_VER}${NC}  •  npm  ${GREEN}v${NPM_VER}${NC}"
echo ""

# ── Install dependencies if needed ────────────────────────────
if [ ! -d "node_modules" ]; then
    echo " Installing dependencies (first run)..."
    npm install
    echo ""
fi

# ── Launch ────────────────────────────────────────────────────
echo " Starting Travan UAV Sim..."

# macOS packaged app
if [ -d "dist-electron/mac/Travan UAV Sim.app" ]; then
    echo " Launching packaged macOS app..."
    open "dist-electron/mac/Travan UAV Sim.app"
    exit 0
fi

# Linux AppImage
if [ -f dist-electron/*.AppImage ]; then
    APP=$(ls dist-electron/*.AppImage | head -1)
    chmod +x "$APP"
    "$APP" &
    exit 0
fi

# Dev mode fallback
echo " Running in development mode..."
echo " (Ctrl+C to stop)"
echo ""
npm run electron:dev
