import { AppData } from "@/types/skincare";

/**
 * Lightweight client-side Google Drive sync using Google Identity Services (GIS)
 * with the privacy-preserving `drive.file` scope (the app can ONLY access files
 * inside its own `SkincareTracker` folder).
 */

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER_NAME = "SkincareTracker";
const DATA_FILE_NAME = "cadence-data.json";

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required"));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Google Sign-In script. Check your connection."));
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export async function requestGoogleDriveToken(clientId: string): Promise<string> {
  if (!clientId.trim()) {
    throw new Error("Please enter your Google Cloud OAuth Client ID in Settings first.");
  }
  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error("Google Identity Services failed to initialize.");
  }

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description || resp.error || "Google sign-in was cancelled."
            )
          );
          return;
        }
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: "" });
  });
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google Drive error (${res.status}): ${text.slice(0, 180)}`);
  }
  return res;
}

async function findOrCreateFolder(accessToken: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`,
    accessToken
  );
  const searchJson = await searchRes.json();
  if (searchJson.files?.length > 0) {
    return searchJson.files[0].id as string;
  }

  const createRes = await driveFetch(
    "https://www.googleapis.com/drive/v3/files",
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: FOLDER_NAME,
        mimeType: "application/vnd.google-apps.folder",
      }),
    }
  );
  const created = await createRes.json();
  return created.id as string;
}

async function findDataFile(
  accessToken: string,
  folderId: string
): Promise<string | null> {
  const q = encodeURIComponent(
    `name='${DATA_FILE_NAME}' and '${folderId}' in parents and trashed=false`
  );
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,modifiedTime)&spaces=drive`,
    accessToken
  );
  const json = await res.json();
  return json.files?.[0]?.id ?? null;
}

/**
 * Uploads the complete AppData (including compressed product thumbnails) to
 * `My Drive / SkincareTracker / cadence-data.json`.
 */
export async function backupToGoogleDrive(
  accessToken: string,
  data: AppData
): Promise<{ syncedAt: string; fileId: string }> {
  const folderId = await findOrCreateFolder(accessToken);
  const existingFileId = await findDataFile(accessToken, folderId);
  const syncedAt = new Date().toISOString();

  // Exclude sensitive local API keys from cloud backup for security hygiene
  const sanitized: AppData = {
    ...data,
    updatedAt: syncedAt,
    settings: {
      ...data.settings,
      geminiApiKey: undefined,
      lastDriveSyncAt: syncedAt,
    },
  };

  const payload = JSON.stringify(sanitized, null, 2);

  if (existingFileId) {
    await driveFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
      accessToken,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: payload,
      }
    );
    return { syncedAt, fileId: existingFileId };
  }

  const boundary = "cadence_drive_boundary_9372";
  const metadata = JSON.stringify({
    name: DATA_FILE_NAME,
    parents: [folderId],
    mimeType: "application/json",
  });

  const multipartBody = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    "Content-Type: application/json",
    "",
    payload,
    `--${boundary}--`,
  ].join("\r\n");

  const createRes = await driveFetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    accessToken,
    {
      method: "POST",
      headers: {
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  const created = await createRes.json();
  return { syncedAt, fileId: created.id as string };
}

/**
 * Restores AppData from `My Drive / SkincareTracker / cadence-data.json`,
 * preserving local API key & OAuth Client ID settings.
 */
export async function restoreFromGoogleDrive(
  accessToken: string,
  currentSettings: AppData["settings"]
): Promise<AppData> {
  const folderId = await findOrCreateFolder(accessToken);
  const fileId = await findDataFile(accessToken, folderId);
  if (!fileId) {
    throw new Error(
      "No backup found in Google Drive yet (SkincareTracker/cadence-data.json). Run Backup first."
    );
  }

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    accessToken
  );
  const remote = (await res.json()) as AppData;
  if (!remote || !Array.isArray(remote.products) || !remote.schedule) {
    throw new Error("The backup file in Google Drive appears to be invalid.");
  }

  return {
    ...remote,
    settings: {
      ...remote.settings,
      geminiApiKey: currentSettings.geminiApiKey,
      geminiModel: currentSettings.geminiModel ?? remote.settings.geminiModel,
      googleClientId: currentSettings.googleClientId ?? remote.settings.googleClientId,
      lastDriveSyncAt: new Date().toISOString(),
    },
  };
}
