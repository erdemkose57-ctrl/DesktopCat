import { app, BrowserWindow, ipcMain, nativeImage, screen, Tray, Menu } from 'electron';
import { activeWindow } from 'get-windows';
import { getAppInfo } from './app-context.js';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const usageFile = path.join(app.getPath('userData'), 'app-usage.json');
const dayKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const defaultUsage = () => ({ date: dayKey(), secondsByApp: {} });

let overlay;
let tray;
let usage = defaultUsage();
let activeApp = null;
const isWayland = process.platform === 'linux' &&
  (process.env.XDG_SESSION_TYPE === 'wayland' || Boolean(process.env.WAYLAND_DISPLAY && !process.env.DISPLAY));
let lastPollError = isWayland ? 'Foreground-app detection is unavailable in Wayland sessions.' : '';
let pollInFlight = false;

function readUsage() {
  if (!existsSync(usageFile)) return defaultUsage();

  const saved = JSON.parse(readFileSync(usageFile, 'utf8'));
  if (saved.date !== dayKey() || typeof saved.secondsByApp !== 'object' || saved.secondsByApp === null) {
    return defaultUsage();
  }
  return { date: saved.date, secondsByApp: saved.secondsByApp };
}

function saveUsage() {
  writeFileSync(usageFile, JSON.stringify(usage), { mode: 0o600 });
}

function sendSnapshot() {
  if (!overlay || overlay.isDestroyed()) return;
  overlay.webContents.send('usage:snapshot', {
    activeApp,
    secondsByApp: usage.secondsByApp,
    detectionAvailable: !lastPollError
  });
}

async function pollActiveApp() {
  if (pollInFlight) return;
  if (isWayland) {
    activeApp = null;
    sendSnapshot();
    return;
  }
  pollInFlight = true;
  try {
    const { owner } = (await activeWindow({
      accessibilityPermission: false,
      screenRecordingPermission: false
    })) ?? {};
    const nextApp = getAppInfo(owner);
    if (nextApp) {
      usage.secondsByApp[nextApp.id] = (usage.secondsByApp[nextApp.id] ?? 0) + 1;
    }
    activeApp = nextApp;
    lastPollError = '';
    sendSnapshot();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== lastPollError) {
      console.warn(`Foreground-app detection is unavailable: ${message}`);
      lastPollError = message;
    }
    activeApp = null;
    sendSnapshot();
  } finally {
    pollInFlight = false;
  }
}

function displayBounds() {
  return screen.getAllDisplays().reduce((bounds, display) => ({
    left: Math.min(bounds.left, display.bounds.x),
    top: Math.min(bounds.top, display.bounds.y),
    right: Math.max(bounds.right, display.bounds.x + display.bounds.width),
    bottom: Math.max(bounds.bottom, display.bounds.y + display.bounds.height)
  }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
}

function createOverlay() {
  const bounds = displayBounds();
  overlay = new BrowserWindow({
    x: bounds.left,
    y: bounds.top,
    width: bounds.right - bounds.left,
    height: bounds.bottom - bounds.top,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: true,
    webPreferences: {
      preload: path.join(here, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile(path.join(here, 'index.html'));
  overlay.on('closed', () => { overlay = null; });
}

function createTray() {
  const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="7" fill="#5436a8"/><g stroke="#5436a8" stroke-width="2" stroke-linecap="round" fill="none"><path d="M11 11 6 7m4 10H4m7 4-5 5m15-15 5-4m-3 10h7m-8 4 5 5"/></g><circle cx="14" cy="15" r="1" fill="white"/><circle cx="18" cy="15" r="1" fill="white"/></svg>';
  tray = new Tray(nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`));
  tray.setToolTip('Desktop Spider');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show spider', click: () => overlay?.show() },
    { label: 'Quit', click: () => app.quit() }
  ]));
}

ipcMain.on('overlay:set-interactive', (_event, interactive) => {
  if (overlay && !overlay.isDestroyed()) {
    overlay.setIgnoreMouseEvents(!interactive, { forward: true });
  }
});

ipcMain.on('overlay:toggle-visibility', () => {
  if (!overlay || overlay.isDestroyed()) return;
  if (overlay.isVisible()) overlay.hide();
  else overlay.show();
});

ipcMain.handle('usage:get', () => ({
  activeApp,
  secondsByApp: usage.secondsByApp,
  detectionAvailable: !lastPollError
}));

app.whenReady().then(() => {
  usage = readUsage();
  createOverlay();
  createTray();
  pollActiveApp();
  setInterval(() => {
    void pollActiveApp();
  }, 1000);
  setInterval(saveUsage, 10000);
});

app.on('before-quit', saveUsage);
