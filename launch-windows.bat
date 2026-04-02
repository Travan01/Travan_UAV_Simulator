@echo off
setlocal enabledelayedexpansion
title Travan UAV Sim — Launcher
color 0B
cls
echo.
echo  =====================================================
echo   TRAVAN UAV SIM v2.0
echo  =====================================================
echo.

:: ── Check Node.js ─────────────────────────────────────────────
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo  [ERROR] Node.js not found on PATH.
    echo.
    echo  Please install Node.js v20 LTS from:
    echo  https://nodejs.org/en/download
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node --version 2^>^&1') do set NODEVER=%%v
echo  Node.js   %NODEVER%  detected

:: ── Check npm ─────────────────────────────────────────────────
for /f "tokens=*" %%v in ('npm --version 2^>^&1') do set NPMVER=%%v
echo  npm       v%NPMVER%  detected
echo.

:: ── Install dependencies if missing ───────────────────────────
if not exist "node_modules\" (
    echo  Installing dependencies (first run — takes ~2 minutes)...
    echo.
    npm install
    if !errorlevel! neq 0 (
        echo.
        echo  [ERROR] npm install failed. Check your internet connection.
        pause
        exit /b 1
    )
    echo.
    echo  Dependencies installed successfully.
    echo.
)

:: ── Launch ────────────────────────────────────────────────────
echo  Starting Travan UAV Sim...
echo.

:: Try packaged executable first
if exist "dist-electron\win-unpacked\Travan UAV Sim.exe" (
    echo  Launching packaged application...
    start "" "dist-electron\win-unpacked\Travan UAV Sim.exe"
    exit /b 0
)

:: Fall back to dev mode
echo  Running in development mode...
echo  (Close this window to stop the app)
echo.
npm run electron:dev

endlocal
