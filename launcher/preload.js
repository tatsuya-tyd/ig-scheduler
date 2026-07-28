"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("launcher", {
  checkStatus: () => ipcRenderer.invoke("check-status"),
  runInstall: () => ipcRenderer.invoke("run-install"),
  runMigrate: () => ipcRenderer.invoke("run-migrate"),
  runSeed: () => ipcRenderer.invoke("run-seed"),
  saveConfig: (config) => ipcRenderer.invoke("save-config", config),
  startServer: () => ipcRenderer.invoke("start-server"),
  stopServer: () => ipcRenderer.invoke("stop-server"),
  openExternal: (url) => ipcRenderer.invoke("open-external", url),

  onLog: (callback) => {
    const handler = (_event, line) => callback(line);
    ipcRenderer.on("log-line", handler);
    return () => ipcRenderer.removeListener("log-line", handler);
  },
  onStatusChange: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on("status-changed", handler);
    return () => ipcRenderer.removeListener("status-changed", handler);
  },
});
