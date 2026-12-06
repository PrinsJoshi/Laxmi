import "server-only";
import path from "node:path";
import { FileStore, MemoryStore } from "@/lib/storage/json-store";
import { SheetsStore, sheetsConfigured } from "@/lib/storage/sheets";
import type { Store } from "@/lib/types";

export class StorageNotConfiguredError extends Error {
  constructor() {
    super(
      "No database configured. Set GOOGLE_SHEETS_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY (see docs/SETUP.md)."
    );
    this.name = "StorageNotConfiguredError";
  }
}

declare global {
  var __laxmiStore: Store | undefined;
}

/** Test hook */
export function setStore(store: Store | undefined) {
  globalThis.__laxmiStore = store;
}

/**
 * Driver selection:
 *   STORAGE_DRIVER=sheets|file|memory forces a driver.
 *   otherwise: Google Sheets when credentials exist, a local JSON file in development,
 *   and an explicit error in production (Vercel's filesystem is read-only/ephemeral).
 */
export function getStore(): Store {
  if (globalThis.__laxmiStore) return globalThis.__laxmiStore;
  const forced = process.env.STORAGE_DRIVER;
  let store: Store;
  if (forced === "memory") store = new MemoryStore();
  else if (forced === "file") store = new FileStore(process.env.STORAGE_FILE || path.join(process.cwd(), ".data", "store.json"));
  else if (forced === "sheets" || sheetsConfigured()) {
    if (!sheetsConfigured()) throw new StorageNotConfiguredError();
    store = new SheetsStore();
  } else if (process.env.NODE_ENV !== "production") {
    store = new FileStore();
  } else {
    throw new StorageNotConfiguredError();
  }
  globalThis.__laxmiStore = store;
  return store;
}
