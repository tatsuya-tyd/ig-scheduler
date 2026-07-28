"use strict";

const { app, BrowserWindow, ipcMain, shell, Menu } = require("electron");
const path = require("path");
const appManager = require("./lib/appManager");

const ICON_PATH = path.join(__dirname, "assets", "icon.icns");

let controlWindow = null;
let appWindow = null;

function createControlWindow() {
  if (controlWindow) {
    controlWindow.show();
    controlWindow.focus();
    return;
  }
  controlWindow = new BrowserWindow({
    width: 720,
    height: 800,
    minWidth: 560,
    minHeight: 600,
    title: "IG Scheduler — コントロールパネル",
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  controlWindow.loadFile("control.html");
  controlWindow.webContents.on("console-message", (_event, _level, message) => {
    console.log("[control]", message);
  });
  controlWindow.webContents.on("did-fail-load", (_event, code, desc) => {
    console.error("[control] did-fail-load", code, desc);
  });
  controlWindow.on("closed", () => {
    controlWindow = null;
  });
}

function createAppWindow(url) {
  if (appWindow) {
    appWindow.focus();
    return;
  }
  appWindow = new BrowserWindow({
    width: 430,
    height: 900,
    title: "IG Scheduler",
    icon: ICON_PATH,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  appWindow.loadURL(url);
  appWindow.on("closed", () => {
    appWindow = null;
  });
}

function closeAppWindow() {
  if (appWindow) {
    appWindow.destroy();
    appWindow = null;
  }
}

function sendLog(event, line) {
  event.sender.send("log-line", line);
}

function notifyStatus(status) {
  if (controlWindow) {
    controlWindow.webContents.send("status-changed", status);
  }
}

app.whenReady().then(() => {
  createControlWindow();

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "IG Scheduler",
        submenu: [
          {
            label: "コントロールパネルを表示",
            accelerator: "CmdOrCtrl+0",
            click: () => createControlWindow(),
          },
          { type: "separator" },
          { role: "quit", label: "終了" },
        ],
      },
      { role: "editMenu" },
      { role: "windowMenu" },
    ]),
  );

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createControlWindow();
  });
});

app.on("window-all-closed", () => {
  appManager.stopServer();
  app.quit();
});

app.on("before-quit", () => {
  appManager.stopServer();
});

ipcMain.handle("check-status", () => appManager.checkStatus());

ipcMain.handle("run-install", async (event) => {
  await appManager.runCommand("npm install", (line) => sendLog(event, line));
  return appManager.checkStatus();
});

ipcMain.handle("run-migrate", async (event) => {
  appManager.syncEnvForPrisma();
  await appManager.runCommand("npx prisma migrate dev --name init", (line) => sendLog(event, line));
  return appManager.checkStatus();
});

ipcMain.handle("run-seed", async (event) => {
  appManager.syncEnvForPrisma();
  await appManager.runCommand("npm run seed", (line) => sendLog(event, line));
  return appManager.checkStatus();
});

ipcMain.handle("save-config", (_event, config) => {
  appManager.saveMetaConfig(config);
  return appManager.checkStatus();
});

ipcMain.handle("start-server", async (event) => {
  const { port } = await appManager.startServer(
    (line) => sendLog(event, line),
    (code) => {
      closeAppWindow();
      notifyStatus({ state: "crashed", message: `サーバーが予期せず終了しました (code ${code})` });
    },
  );
  const url = appManager.getAppUrl() || `http://localhost:${port}`;
  createAppWindow(url);
  notifyStatus({ state: "running", url });
  return { url };
});

ipcMain.handle("stop-server", () => {
  appManager.stopServer();
  closeAppWindow();
  notifyStatus({ state: "stopped" });
  return appManager.checkStatus();
});

ipcMain.handle("open-external", (_event, url) => shell.openExternal(url));
