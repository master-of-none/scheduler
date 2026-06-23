/// <reference types="vite/client" />

import type { SchedulerBridge } from "../main/preload";

declare global {
  interface Window {
    scheduler: SchedulerBridge;
  }
}
