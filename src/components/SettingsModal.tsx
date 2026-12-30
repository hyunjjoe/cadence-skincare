"use client";

import { useRef, useState } from "react";
import {
  CalendarPlus,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Download,
  ExternalLink,
  KeyRound,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { AppData, AppSettings } from "@/types/skincare";
import {
  backupToGoogleDrive,
  requestGoogleDriveToken,
  restoreFromGoogleDrive,
} from "@/lib/googleDrive";
import {
  generateRoutineIcs,
  requestGoogleCalendarToken,
  syncRoutineToGoogleCalendar,
} from "@/lib/googleCalendar";

interface SettingsModalProps {
  data: AppData;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReplaceAllData: (next: AppData) => void;
  onResetDemo: () => void;
  onClose: () => void;
}

export function SettingsModal({
  data,
  onUpdateSettings,
  onReplaceAllData,
  onResetDemo,
  onClose,
}: SettingsModalProps) {
  const [geminiKey, setGeminiKey] = useState(data.settings.geminiApiKey ?? "");
  const [geminiModel, setGeminiModel] = useState(
    data.settings.geminiModel ?? "gemini-2.5-flash"
  );
  const [googleClientId, setGoogleClientId] = useState(
    data.settings.googleClientId ??
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
      ""
  );
  const [amTime, setAmTime] = useState(data.settings.amRoutineTime ?? "08:00");
  const [pmTime, setPmTime] = useState(data.settings.pmRoutineTime ?? "21:30");

  const [syncBusy, setSyncBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  const importFileRef = useRef<HTMLInputElement>(null);

  const handleSaveKeys = () => {
    onUpdateSettings({
      geminiApiKey: geminiKey.trim() || undefined,
      geminiModel: geminiModel.trim() || "gemini-2.5-flash",
      googleClientId: googleClientId.trim() || undefined,
      amRoutineTime: amTime,
      pmRoutineTime: pmTime,
    });
    setStatusMsg({ tone: "ok", text: "Settings saved on this device." });
  };

  const handleCalendarDirectSync = async () => {
    setStatusMsg(null);
    setSyncBusy("Connecting to Google Calendar…");
    try {
      const clientId = googleClientId.trim();
      const nextSettings: AppSettings = {
        ...data.settings,
        googleClientId: clientId || undefined,
        amRoutineTime: amTime,
        pmRoutineTime: pmTime,
      };
      onUpdateSettings({
        googleClientId: clientId || undefined,
        amRoutineTime: amTime,
        pmRoutineTime: pmTime,
      });
      const token = await requestGoogleCalendarToken(clientId);
      setSyncBusy("Syncing separate Skincare Routine calendar…");
      const result = await syncRoutineToGoogleCalendar(
        token,
        data.products,
        data.schedule,
        nextSettings
      );
      onUpdateSettings({
        googleCalendarId: result.calendarId,
        lastCalendarSyncAt: result.syncedAt,
      });
      setStatusMsg({
        tone: "ok",
        text: `Synced ${result.eventCount} weekly AM/PM events to separate calendar "Skincare Routine (Cadence)"!`,
      });
    } catch (err) {
      setStatusMsg({
        tone: "err",
        text:
          err instanceof Error ? err.message : "Google Calendar sync failed.",
      });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleDownloadIcs = () => {
    onUpdateSettings({ amRoutineTime: amTime, pmRoutineTime: pmTime });
    const ics = generateRoutineIcs(data.products, data.schedule, {
      amRoutineTime: amTime,
      pmRoutineTime: pmTime,
      sandwichMethod: data.settings.sandwichMethod,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cadence-skincare-routine.ics";
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({
      tone: "ok",
      text: "Downloaded .ics file! Import it into a new calendar in Google Calendar or tap it on iPhone.",
    });
  };

  const handleDriveBackup = async () => {
    setStatusMsg(null);
    setSyncBusy("Connecting to Google Drive…");
    try {
      const clientId = googleClientId.trim();
      onUpdateSettings({ googleClientId: clientId || undefined });
      const token = await requestGoogleDriveToken(clientId);
      setSyncBusy("Backing up routine & photos to Google Drive…");
      const { syncedAt } = await backupToGoogleDrive(token, data);
      onUpdateSettings({ lastDriveSyncAt: syncedAt });
      setStatusMsg({
        tone: "ok",
        text: "Backed up to My Drive / SkincareTracker / cadence-data.json",
      });
    } catch (err) {
      setStatusMsg({
        tone: "err",
        text: err instanceof Error ? err.message : "Google Drive backup failed.",
      });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleDriveRestore = async () => {
    setStatusMsg(null);
    setSyncBusy("Connecting to Google Drive…");
    try {
      const clientId = googleClientId.trim();
      onUpdateSettings({ googleClientId: clientId || undefined });
      const token = await requestGoogleDriveToken(clientId);
      setSyncBusy("Restoring from Google Drive…");
      const restored = await restoreFromGoogleDrive(token, {
        ...data.settings,
        googleClientId: clientId || undefined,
      });
      onReplaceAllData(restored);
      setStatusMsg({
        tone: "ok",
        text: "Restored your shelf, schedule, and logs from Google Drive!",
      });
    } catch (err) {
      setStatusMsg({
        tone: "err",
        text: err instanceof Error ? err.message : "Google Drive restore failed.",
      });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleExportJson = () => {
    const sanitized: AppData = {
      ...data,
      settings: { ...data.settings, geminiApiKey: undefined },
    };
    const blob = new Blob([JSON.stringify(sanitized, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cadence-skincare-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({ tone: "ok", text: "Exported backup JSON file." });
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppData;
      if (!parsed || !Array.isArray(parsed.products) || !parsed.schedule) {
        throw new Error("Invalid Cadence backup file.");
      }
      onReplaceAllData({
        ...parsed,
        settings: {
          ...parsed.settings,
          geminiApiKey: data.settings.geminiApiKey,
          googleClientId: data.settings.googleClientId,
        },
      });
      setStatusMsg({ tone: "ok", text: "Imported backup successfully!" });
    } catch (err) {
      setStatusMsg({
        tone: "err",
        text: err instanceof Error ? err.message : "Import failed.",
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings and Sync"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-alabaster shadow-sheet sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stoneBorder bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Settings & Sync</h2>
            <p className="text-xs text-mutedInk">
              Google Calendar, Google Drive & Free Photo AI
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-mutedInk hover:bg-alabaster hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-safe">
          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-2xl border p-3 text-xs font-medium ${
                statusMsg.tone === "ok"
                  ? "border-sage-100 bg-sage-50 text-sage-700"
                  : "border-terracotta-100 bg-terracotta-50 text-terracotta-700"
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Google Calendar (Separate Calendar) Sync */}
          <section className="space-y-3 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarPlus className="h-4 w-4 text-sage-600" />
                <h3 className="text-sm font-bold text-ink">
                  Google Calendar Sync
                </h3>
              </div>
              <span className="rounded-full bg-twilight-50 px-2 py-0.5 text-[10px] font-semibold text-twilight-700 border border-twilight-100">
                Separate Calendar
              </span>
            </div>
            <p className="text-xs leading-relaxed text-mutedInk">
              Creates a dedicated{" "}
              <strong>&ldquo;Skincare Routine (Cadence)&rdquo;</strong> calendar
              with your recurring AM/PM steps, amounts, and how-to instructions
              (never clutters your main calendar).
            </p>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  AM Routine Time
                </label>
                <input
                  type="time"
                  value={amTime}
                  onChange={(e) => setAmTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  PM Routine Time
                </label>
                <input
                  type="time"
                  value={pmTime}
                  onChange={(e) => setPmTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
            </div>

            {data.settings.lastCalendarSyncAt && (
              <p className="text-[11px] text-mutedInk">
                Last calendar sync:{" "}
                {new Date(data.settings.lastCalendarSyncAt).toLocaleString()}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(syncBusy)}
                onClick={handleCalendarDirectSync}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-twilight-600 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Sync to GCal
              </button>
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stoneBorder bg-alabaster py-2.5 text-xs font-semibold text-ink"
              >
                <Download className="h-3.5 w-3.5" />
                Export .ics
              </button>
            </div>
          </section>

          {/* Google Drive Sync Section */}
          <section className="space-y-3 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">
                Google Drive & OAuth Setup
              </h3>
              <span className="rounded-full bg-sage-50 px-2 py-0.5 text-[10px] font-semibold text-sage-700 border border-sage-100">
                Shared Client ID
              </span>
            </div>
            <p className="text-xs leading-relaxed text-mutedInk">
              One free Google Cloud Web Client ID powers both{" "}
              <strong>Google Drive</strong> (<code>drive.file</code>) and{" "}
              <strong>Google Calendar</strong> (<code>calendar.app.created</code>
              ).
            </p>

            <div>
              <label className="text-[11px] font-semibold text-mutedInk">
                Google Cloud OAuth Web Client ID
              </label>
              <input
                type="text"
                placeholder="1234567890-abc.apps.googleusercontent.com"
                value={googleClientId}
                onChange={(e) => setGoogleClientId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
              />
            </div>

            {data.settings.lastDriveSyncAt && (
              <p className="text-[11px] text-mutedInk">
                Last Drive backup:{" "}
                {new Date(data.settings.lastDriveSyncAt).toLocaleString()}
              </p>
            )}

            {syncBusy && (
              <div className="flex items-center gap-2 rounded-xl bg-sage-50 px-3 py-2 text-xs font-medium text-sage-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{syncBusy}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(syncBusy)}
                onClick={handleDriveBackup}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-sage-500 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                <CloudUpload className="h-4 w-4" />
                Backup Drive
              </button>
              <button
                type="button"
                disabled={Boolean(syncBusy)}
                onClick={handleDriveRestore}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stoneBorder bg-alabaster py-2.5 text-xs font-semibold text-ink disabled:opacity-50"
              >
                <CloudDownload className="h-4 w-4" />
                Restore
              </button>
            </div>
          </section>

          {/* Free Gemini API Section */}
          <section className="space-y-3 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-sage-600" />
                <h3 className="text-sm font-bold text-ink">
                  Free Photo Recognition (Gemini)
                </h3>
              </div>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage-600"
              >
                Get free key <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-mutedInk">
                Gemini API Key (stored locally on device)
              </label>
              <input
                type="password"
                placeholder="AIza..."
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-mutedInk">
                Model (Free Flash Lineup)
              </label>
              <input
                type="text"
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveKeys}
              className="w-full rounded-xl bg-ink py-2.5 text-xs font-semibold text-white"
            >
              Save Settings
            </button>
          </section>

          {/* Local File Backup & Reset */}
          <section className="space-y-2.5 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <h3 className="text-sm font-bold text-ink">
              Offline File Backup & Data
            </h3>
            <input
              ref={importFileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => handleImportJson(e.target.files?.[0])}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stoneBorder bg-alabaster py-2 text-xs font-semibold text-ink"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => importFileRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stoneBorder bg-alabaster py-2 text-xs font-semibold text-ink"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Reset products and schedule back to your default personalized routine?"
                  )
                ) {
                  onResetDemo();
                  setStatusMsg({
                    tone: "ok",
                    text: "Reset to your default routine.",
                  });
                }
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-terracotta-100 bg-terracotta-50 py-2 text-xs font-semibold text-terracotta-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Default Routine
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
