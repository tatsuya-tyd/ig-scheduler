"use strict";

/**
 * Core launcher logic, deliberately kept free of any Electron API so it can
 * be exercised directly with plain Node (see the verification step in the
 * plan) without needing to drive an actual window.
 */

const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");
const { spawn } = require("child_process");

const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const ENV_LOCAL_PATH = path.join(PROJECT_ROOT, ".env.local");
const ENV_EXAMPLE_PATH = path.join(PROJECT_ROOT, ".env.local.example");
const ENV_PATH = path.join(PROJECT_ROOT, ".env");
const DEV_DB_PATH = path.join(PROJECT_ROOT, "prisma", "dev.db");
const DEFAULT_PORT = 3000;
const LOCAL_URL_RE = /(?:Local|localhost):\s*(?:https?:\/\/)?(?:localhost|127\.0\.0\.1):(\d+)/i;

let serverChild = null;
let serverPort = null;

function parseEnvFile(filePath) {
  const values = {};
  if (!fs.existsSync(filePath)) return values;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

function isPlaceholder(value) {
  if (!value) return true;
  return /placeholder|your-domain|your_|change-me|example/i.test(value);
}

/** Creates .env.local from the example file if missing, auto-generating the secrets that don't need a human decision. */
function ensureEnvLocal() {
  if (fs.existsSync(ENV_LOCAL_PATH)) return;

  let content = fs.existsSync(ENV_EXAMPLE_PATH) ? fs.readFileSync(ENV_EXAMPLE_PATH, "utf8") : "";
  const tokenKey = crypto.randomBytes(32).toString("base64");
  const sessionSecret = crypto.randomBytes(32).toString("hex");
  const cronSecret = crypto.randomBytes(16).toString("hex");

  content = content
    .replace(/^TOKEN_ENCRYPTION_KEY=.*$/m, `TOKEN_ENCRYPTION_KEY=${tokenKey}`)
    .replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${sessionSecret}`)
    .replace(/^CRON_SECRET=.*$/m, `CRON_SECRET=${cronSecret}`)
    .replace(/^META_APP_ID=.*$/m, "META_APP_ID=placeholder-set-me")
    .replace(/^META_APP_SECRET=.*$/m, "META_APP_SECRET=placeholder-set-me");

  fs.writeFileSync(ENV_LOCAL_PATH, content);
}

/** Prisma CLI only reads .env, not .env.local — keep them in sync transparently. */
function syncEnvForPrisma() {
  ensureEnvLocal();
  fs.copyFileSync(ENV_LOCAL_PATH, ENV_PATH);
}

function checkStatus() {
  const env = parseEnvFile(ENV_LOCAL_PATH);
  return {
    installed: fs.existsSync(path.join(PROJECT_ROOT, "node_modules")),
    envReady: fs.existsSync(ENV_LOCAL_PATH),
    metaConfigured: !isPlaceholder(env.META_APP_ID) && !isPlaceholder(env.META_APP_SECRET),
    dbReady: fs.existsSync(DEV_DB_PATH),
    serverRunning: serverChild !== null,
  };
}

function saveMetaConfig({ appId, appSecret, redirectUri }) {
  ensureEnvLocal();
  let content = fs.readFileSync(ENV_LOCAL_PATH, "utf8");

  const setLine = (src, key, value) => {
    const pattern = new RegExp(`^${key}=.*$`, "m");
    const line = `${key}=${value}`;
    return pattern.test(src) ? src.replace(pattern, line) : `${src}\n${line}`;
  };

  content = setLine(content, "META_APP_ID", appId.trim());
  content = setLine(content, "META_APP_SECRET", appSecret.trim());
  if (redirectUri && redirectUri.trim()) {
    content = setLine(content, "META_REDIRECT_URI", redirectUri.trim());
  }

  fs.writeFileSync(ENV_LOCAL_PATH, content);
}

function loginShellSpawn(command, cwd, extraEnv) {
  const shell = process.env.SHELL || "/bin/zsh";
  return spawn(shell, ["-l", "-c", command], {
    cwd,
    env: { ...process.env, ...extraEnv },
    detached: true,
  });
}

/** Runs a one-shot command (install/migrate/seed) to completion, streaming output line-by-line. */
function runCommand(command, onLog) {
  return new Promise((resolve, reject) => {
    const child = loginShellSpawn(command, PROJECT_ROOT);
    let lastError = "";

    const pipe = (stream) => {
      stream.on("data", (chunk) => {
        const text = chunk.toString();
        lastError = (lastError + text).slice(-4000);
        text
          .split("\n")
          .filter(Boolean)
          .forEach((line) => onLog && onLog(line));
      });
    };
    pipe(child.stdout);
    pipe(child.stderr);

    child.on("error", (err) => reject(err));
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`コマンドが失敗しました (code ${code}): ${command}\n${lastError.slice(-500)}`));
    });
  });
}

function pingServer(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}/`, (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Starts `npm run dev` and resolves once the server responds, or rejects on
 * crash/timeout. Next.js auto-picks the next free port if 3000 is taken
 * (e.g. by an unrelated project already running), so the actual port is
 * parsed from its own startup log rather than assumed.
 */
function startServer(onLog, onExit) {
  if (serverChild) {
    return Promise.resolve({ port: serverPort });
  }

  return new Promise((resolve, reject) => {
    const child = loginShellSpawn("npm run dev", PROJECT_ROOT);
    serverChild = child;
    let settled = false;
    let detectedPort = null;

    const pipe = (stream) => {
      stream.on("data", (chunk) => {
        const text = chunk.toString();
        if (!detectedPort) {
          const match = text.match(LOCAL_URL_RE);
          if (match) detectedPort = Number(match[1]);
        }
        text
          .split("\n")
          .filter(Boolean)
          .forEach((line) => onLog && onLog(line));
      });
    };
    pipe(child.stdout);
    pipe(child.stderr);

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        serverChild = null;
        reject(err);
      }
    });

    child.on("exit", (code) => {
      serverChild = null;
      serverPort = null;
      if (!settled) {
        settled = true;
        reject(new Error("サーバーが起動前に終了しました"));
      } else {
        // Crashed after we already reported it as running.
        onExit && onExit(code);
      }
    });

    const deadline = Date.now() + 45_000;
    const poll = async () => {
      if (settled) return;
      const port = detectedPort || DEFAULT_PORT;
      const ok = await pingServer(port);
      if (ok) {
        settled = true;
        serverPort = port;
        resolve({ port });
        return;
      }
      if (Date.now() > deadline) {
        settled = true;
        stopServer();
        reject(new Error("サーバーの起動がタイムアウトしました"));
        return;
      }
      setTimeout(poll, 700);
    };
    setTimeout(poll, 700);
  });
}

function stopServer() {
  if (!serverChild) return;
  const pid = serverChild.pid;
  serverChild = null;
  try {
    // Negative pid targets the whole detached process group so the actual
    // `next dev` grandchild (spawned by npm, not by us directly) dies too.
    process.kill(-pid, "SIGTERM");
  } catch {
    // process may already be gone
  }
  setTimeout(() => {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      // already dead — expected in the common case
    }
  }, 4000);
}

module.exports = {
  PROJECT_ROOT,
  checkStatus,
  ensureEnvLocal,
  syncEnvForPrisma,
  saveMetaConfig,
  runCommand,
  startServer,
  stopServer,
  isServerRunning: () => serverChild !== null,
  getAppUrl: () => (serverPort ? `http://localhost:${serverPort}` : null),
};
