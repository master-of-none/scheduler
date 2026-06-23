import { app, BrowserWindow, ipcMain, Notification } from "electron";
import { join } from "node:path";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import type { SyncState, Task } from "@scheduler/shared";

type Credentials = {
  apiBaseUrl: string;
  accessToken?: string;
  refreshToken?: string;
};

type QueuedRequest = {
  id: string;
  path: string;
  method: "POST" | "PUT";
  body: unknown;
  createdAt: string;
};

let mainWindow: BrowserWindow | undefined;

const dataDir = () => app.getPath("userData");
const filePath = (name: string) => join(dataDir(), name);

async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(filePath(name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(name: string, value: unknown) {
  await mkdir(dataDir(), { recursive: true });
  await writeFile(filePath(name), JSON.stringify(value, null, 2));
}

async function getCredentials(): Promise<Credentials> {
  return readJson<Credentials>("credentials.json", {
    apiBaseUrl: process.env.VITE_API_BASE_URL ?? "http://localhost:4020"
  });
}

async function authedFetch(path: string, init: RequestInit = {}) {
  const credentials = await getCredentials();
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  if (credentials.accessToken) headers.set("authorization", `Bearer ${credentials.accessToken}`);

  return fetch(`${credentials.apiBaseUrl}${path}`, {
    ...init,
    headers
  });
}

async function queueRequest(request: Omit<QueuedRequest, "id" | "createdAt">) {
  const queue = await readJson<QueuedRequest[]>("offline-queue.json", []);
  queue.push({ ...request, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  await writeJson("offline-queue.json", queue);
}

async function replayQueue() {
  const queue = await readJson<QueuedRequest[]>("offline-queue.json", []);
  const remaining: QueuedRequest[] = [];
  for (const item of queue) {
    try {
      const res = await authedFetch(item.path, {
        method: item.method,
        body: JSON.stringify(item.body)
      });
      if (!res.ok) remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  await writeJson("offline-queue.json", remaining);
  return { replayed: queue.length - remaining.length, remaining: remaining.length };
}

async function syncState(): Promise<{ state?: SyncState; offline: boolean; error?: string }> {
  try {
    await replayQueue();
    const res = await authedFetch("/sync/state");
    if (!res.ok) throw new Error(`Sync failed: ${res.status}`);
    const state = (await res.json()) as SyncState;
    await writeJson("cache.json", state);
    return { state, offline: false };
  } catch (error) {
    const state = await readJson<SyncState | undefined>("cache.json", undefined);
    return {
      state,
      offline: true,
      error: error instanceof Error ? error.message : "Unable to sync"
    };
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1040,
    minHeight: 720,
    title: "Schedule Enforcer",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();

  ipcMain.handle("auth:login", async (_event, credentials: { apiBaseUrl: string; email: string; password: string }) => {
    const res = await fetch(`${credentials.apiBaseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: credentials.email, password: credentials.password })
    });
    if (!res.ok) throw new Error("Invalid login");
    const tokens = (await res.json()) as { accessToken: string; refreshToken: string };
    await writeJson("credentials.json", { apiBaseUrl: credentials.apiBaseUrl, ...tokens });
    return tokens;
  });

  ipcMain.handle("sync:state", syncState);

  ipcMain.handle("api:mutate", async (_event, request: Omit<QueuedRequest, "id" | "createdAt">) => {
    try {
      const res = await authedFetch(request.path, {
        method: request.method,
        body: JSON.stringify(request.body)
      });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      return { ok: true, data: await res.json(), queued: false };
    } catch (error) {
      await queueRequest(request);
      return {
        ok: false,
        queued: true,
        error: error instanceof Error ? error.message : "Queued offline"
      };
    }
  });

  ipcMain.handle("window:setAlwaysOnTop", (_event, enabled: boolean) => {
    mainWindow?.setAlwaysOnTop(enabled);
    return enabled;
  });

  ipcMain.handle("notify", (_event, payload: { title: string; body: string }) => {
    if (Notification.isSupported()) {
      new Notification(payload).show();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

setInterval(async () => {
  const { state } = await syncState();
  const current = state?.today.find((task: Task) => task.status === "planned");
  if (current && Notification.isSupported()) {
    new Notification({
      title: "Schedule check-in",
      body: `${current.title} is waiting. Open the app and start or record why you are skipping.`
    }).show();
  }
}, 30 * 60 * 1000);
