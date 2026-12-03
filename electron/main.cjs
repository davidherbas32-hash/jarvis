// CommonJS on purpose: Electron's main process loads this directly, no
// bundler/transpile step needed before `electron .` or packaging.
const { app, BrowserWindow } = require("electron");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const PORT = Number(process.env.PORT) || 8787;
const IS_DEV = process.env.ELECTRON_IS_DEV === "1";

// In a packaged app, extraResources (server/dist, server/node_modules,
// client/dist) land under process.resourcesPath instead of next to this file.
const serverEntry = app.isPackaged
  ? path.join(process.resourcesPath, "server/dist/index.js")
  : path.join(__dirname, "../server/dist/index.js");
const serverCwd = app.isPackaged
  ? path.join(process.resourcesPath, "server")
  : path.join(__dirname, "../server");

let devServerProcess = null;

function startServer() {
  process.env.PORT = String(PORT);

  if (IS_DEV) {
    // Dev convenience: run the server's TS entry straight through tsx so
    // edits to server/src are picked up without a manual rebuild step.
    devServerProcess = spawn(
      process.platform === "win32" ? "npx.cmd" : "npx",
      ["tsx", "watch", "src/index.ts"],
      {
        cwd: path.join(__dirname, "../server"),
        stdio: "inherit",
        env: process.env,
      }
    );
    return;
  }

  // Production: server/src/index.ts calls app.listen() at module scope, so
  // requiring the compiled entry in-process is enough to start it.
  process.chdir(serverCwd);
  require(serverEntry);
}

function waitForServer(url, retriesLeft = 50, delayMs = 200) {
  return new Promise((resolve, reject) => {
    const attempt = (remaining) => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on("error", () => {
          if (remaining <= 0) {
            reject(new Error(`Server did not become ready at ${url}`));
            return;
          }
          setTimeout(() => attempt(remaining - 1), delayMs);
        });
    };
    attempt(retriesLeft);
  });
}

let mainWindow = null;

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: "#0a0e14",
    webPreferences: {
      // The renderer only ever talks to our own local server over plain
      // HTTP and needs no Node/IPC access, so keep it locked down.
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  try {
    await waitForServer(`http://localhost:${PORT}/api/health`);
  } catch (err) {
    console.error(err);
  }

  mainWindow.loadURL(`http://localhost:${PORT}`);
}

app.whenReady().then(() => {
  startServer();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (devServerProcess) {
    devServerProcess.kill();
  }
  // Standard Electron convention: apps stay running on macOS until the
  // user explicitly quits (Cmd+Q), even with no windows open.
  if (process.platform !== "darwin") {
    app.quit();
  }
});
