"use strict";

const logEl = document.getElementById("log");
const primaryBtn = document.getElementById("primary-action");
const seedBtn = document.getElementById("seed-action");
const serverDot = document.getElementById("server-dot");
const serverLabel = document.getElementById("server-label");
const serverStatusText = document.getElementById("server-status-text");
const configForm = document.getElementById("config-form");
const appIdInput = document.getElementById("meta-app-id");
const appSecretInput = document.getElementById("meta-app-secret");
const saveResult = document.getElementById("save-result");
const openMetaSiteBtn = document.getElementById("open-meta-site");
const clearLogBtn = document.getElementById("clear-log");

const rows = {
  installed: document.querySelector('[data-key="installed"]'),
  dbReady: document.querySelector('[data-key="dbReady"]'),
  metaConfigured: document.querySelector('[data-key="metaConfigured"]'),
  serverRunning: document.querySelector('[data-key="serverRunning"]'),
};

let busy = false;
let lastStatus = null;

function log(line) {
  logEl.textContent += (logEl.textContent ? "\n" : "") + line;
  logEl.scrollTop = logEl.scrollHeight;
}

function setRowState(row, ok) {
  const dot = row.querySelector(".dot");
  dot.classList.remove("ok", "pending", "error");
  dot.classList.add(ok ? "ok" : "pending");
}

function setBusy(isBusy) {
  busy = isBusy;
  document.querySelectorAll("button").forEach((btn) => {
    if (btn === primaryBtn) return; // primary button manages its own label/disabled state
    btn.disabled = isBusy;
  });
  renderPrimaryButton(lastStatus);
}

function renderPrimaryButton(status) {
  if (!status) {
    primaryBtn.textContent = "状態を確認しています…";
    primaryBtn.disabled = true;
    return;
  }

  primaryBtn.classList.remove("stop");

  if (busy) {
    primaryBtn.textContent = "処理中…";
    primaryBtn.disabled = true;
    return;
  }

  if (status.serverRunning) {
    primaryBtn.textContent = "停止する";
    primaryBtn.classList.add("stop");
    primaryBtn.disabled = false;
    primaryBtn.onclick = handleStop;
    return;
  }

  if (!status.installed || !status.dbReady) {
    primaryBtn.textContent = "セットアップして起動する";
    primaryBtn.onclick = handleFullSetupAndStart;
  } else {
    primaryBtn.textContent = "起動する";
    primaryBtn.onclick = handleStart;
  }
  primaryBtn.disabled = false;
}

function render(status) {
  lastStatus = status;
  setRowState(rows.installed, status.installed);
  setRowState(rows.dbReady, status.dbReady);
  setRowState(rows.metaConfigured, status.metaConfigured);
  setRowState(rows.serverRunning, status.serverRunning);

  serverStatusText.textContent = status.serverRunning ? "起動中" : "停止中";

  serverDot.classList.remove("ok", "pending", "error");
  if (status.serverRunning) {
    serverDot.classList.add("ok");
    serverLabel.textContent = "アプリは起動中です";
  } else {
    serverDot.classList.add("pending");
    serverLabel.textContent = "アプリは停止しています";
  }

  renderPrimaryButton(status);
}

async function refreshStatus() {
  const status = await window.launcher.checkStatus();
  render(status);
  return status;
}

async function handleInstall() {
  setBusy(true);
  try {
    const status = await window.launcher.runInstall();
    render(status);
  } catch (err) {
    log(`✗ ${err.message || err}`);
  } finally {
    setBusy(false);
  }
}

async function handleMigrate() {
  setBusy(true);
  try {
    const status = await window.launcher.runMigrate();
    render(status);
  } catch (err) {
    log(`✗ ${err.message || err}`);
  } finally {
    setBusy(false);
  }
}

async function handleSeed() {
  setBusy(true);
  try {
    const status = await window.launcher.runSeed();
    render(status);
    log("✓ デモデータを投入しました。起動後、ログイン画面の「デモデータでログイン」から確認できます。");
  } catch (err) {
    log(`✗ ${err.message || err}`);
  } finally {
    setBusy(false);
  }
}

async function handleStart() {
  setBusy(true);
  try {
    await window.launcher.startServer();
  } catch (err) {
    log(`✗ ${err.message || err}`);
  } finally {
    setBusy(false);
    refreshStatus();
  }
}

async function handleStop() {
  setBusy(true);
  try {
    const status = await window.launcher.stopServer();
    render(status);
  } finally {
    setBusy(false);
  }
}

async function handleFullSetupAndStart() {
  setBusy(true);
  try {
    let status = lastStatus;
    if (!status.installed) {
      status = await window.launcher.runInstall();
      render(status);
    }
    if (!status.dbReady) {
      status = await window.launcher.runMigrate();
      render(status);
    }
    await window.launcher.startServer();
  } catch (err) {
    log(`✗ ${err.message || err}`);
  } finally {
    setBusy(false);
    refreshStatus();
  }
}

rows.installed.querySelector("[data-action]").addEventListener("click", handleInstall);
rows.dbReady.querySelector("[data-action]").addEventListener("click", handleMigrate);
rows.metaConfigured.querySelector("[data-action]").addEventListener("click", () => {
  appIdInput.focus();
  appIdInput.scrollIntoView({ behavior: "smooth", block: "center" });
});

seedBtn.addEventListener("click", handleSeed);

configForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const appId = appIdInput.value.trim();
  const appSecret = appSecretInput.value.trim();
  if (!appId || !appSecret) {
    saveResult.textContent = "App IDとApp Secretの両方を入力してください";
    saveResult.style.color = "var(--danger)";
    return;
  }
  const status = await window.launcher.saveConfig({ appId, appSecret });
  render(status);
  saveResult.textContent = "保存しました";
  saveResult.style.color = "var(--success)";
  appSecretInput.value = "";
  setTimeout(() => {
    saveResult.textContent = "";
  }, 3000);
});

openMetaSiteBtn.addEventListener("click", () => {
  window.launcher.openExternal("https://developers.facebook.com/");
});

clearLogBtn.addEventListener("click", () => {
  logEl.textContent = "";
});

window.launcher.onLog(log);
window.launcher.onStatusChange((status) => {
  if (status.state === "running") {
    log(`✓ サーバーが起動しました (${status.url})`);
  } else if (status.state === "stopped") {
    log("■ サーバーを停止しました");
  } else if (status.state === "crashed") {
    log(`✗ ${status.message}`);
  }
  refreshStatus();
});

refreshStatus();
