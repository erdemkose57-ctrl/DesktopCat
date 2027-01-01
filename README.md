# Desktop Spider

A small Electron desktop companion that walks the edges of your screen, chats about the app you are using, and stays out of the way. Its window is transparent, borderless, and click-through except when you interact with the spider or its settings.

## Run

Requires Node.js 22.12 or newer. Install the packages, then start the app:

```sh
npm install
npm start
```

The spider appears as a floating overlay and in the system tray. Use the tray menu to show it again or quit.

## App awareness and privacy

Midge notices the foreground app name and counts time spent in browsers, VS Code, and other apps. Browser time over 60 minutes gets a gentle nudge; VS Code time over 45 minutes gets a sleepy message. Change either limit in the spider's settings. The timer resets daily.

Only app names and per-app time totals are stored locally in the operating system's app-data folder. Window titles and URLs are not used or saved; keystrokes and screenshots are never accessed. On Windows, app detection uses a small built-in PowerShell monitor, so no native module compilation is needed. On macOS the app disables optional accessibility and screen-recording permission checks; on Linux, active-window detection may be unavailable in Wayland sessions.

## Platform notes

Electron supports Windows, macOS, and Linux. The overlay spans connected displays. Active-window detection depends on operating-system support; the app continues to work as a desktop pet if detection is unavailable.
