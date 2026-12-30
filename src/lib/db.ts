import { AppData } from "@/types/skincare";
import { createInitialAppData } from "@/lib/templates";

const DB_NAME = "cadence_skincare_db";
const DB_VERSION = 1;
const STORE_NAME = "app_state";
const STATE_KEY = "root";
const FALLBACK_LS_KEY = "cadence_skincare_state_v1";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB open error"));
  });
}

export async function loadAppData(): Promise<AppData> {
  try {
    const db = await openDb();
    const data = await new Promise<AppData | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as AppData | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (data && data.version && Array.isArray(data.products)) {
      return data;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && Array.isArray(parsed.products)) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse errors
  }

  const initial = createInitialAppData();
  await saveAppData(initial);
  return initial;
}

export async function saveAppData(data: AppData): Promise<void> {
  const stamped: AppData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stamped, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return;
  } catch {
    try {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(stamped));
    } catch {
      const withoutPhotos: AppData = {
        ...stamped,
        products: stamped.products.map((p) => ({
          ...p,
          photoDataUrl: undefined,
        })),
      };
      window.localStorage.setItem(
        FALLBACK_LS_KEY,
        JSON.stringify(withoutPhotos)
      );
    }
  }
}
