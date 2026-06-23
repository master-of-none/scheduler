import { contextBridge, ipcRenderer } from "electron";

const scheduler = {
  login: (credentials: { apiBaseUrl: string; email: string; password: string }) =>
    ipcRenderer.invoke("auth:login", credentials),
  syncState: () => ipcRenderer.invoke("sync:state"),
  mutate: (request: { path: string; method: "POST" | "PUT"; body: unknown }) =>
    ipcRenderer.invoke("api:mutate", request),
  setAlwaysOnTop: (enabled: boolean) => ipcRenderer.invoke("window:setAlwaysOnTop", enabled),
  notify: (payload: { title: string; body: string }) => ipcRenderer.invoke("notify", payload)
};

contextBridge.exposeInMainWorld("scheduler", scheduler);

export type SchedulerBridge = typeof scheduler;
