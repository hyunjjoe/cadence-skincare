"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Settings, Smartphone } from "lucide-react";
import {
  AppData,
  AppSettings,
  DAYS_OF_WEEK,
  DailyLog,
  DayOfWeek,
  FixAction,
  Product,
  SkinStatus,
  TimeOfDay,
  WeeklySchedule,
} from "@/types/skincare";
import { loadAppData, saveAppData } from "@/lib/db";
import {
  analyzeRoutine,
  applyCompatibilityFix,
  evaluateProductPair,
} from "@/lib/compatibility";
import { SCHEDULE_TEMPLATES, createInitialAppData } from "@/lib/templates";
import { AppTab, BottomNav } from "@/components/BottomNav";
import { TodayView } from "@/components/TodayView";
import { WeekView } from "@/components/WeekView";
import { ProgressView } from "@/components/ProgressView";
import { ShelfView } from "@/components/ShelfView";
import { CheckView } from "@/components/CheckView";
import { ScanProductModal } from "@/components/ScanProductModal";
import { SettingsModal } from "@/components/SettingsModal";
import { WidgetModal } from "@/components/WidgetModal";

function getTodayInfo(): { dayOfWeek: DayOfWeek; dateStr: string } {
  const now = new Date();
  const jsDay = now.getDay();
  const map: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return { dayOfWeek: map[jsDay], dateStr: `${y}-${m}-${d}` };
}

function smartScheduleNewProduct(
  product: Product,
  products: Product[],
  schedule: WeeklySchedule
): WeeklySchedule {
  const byId = new Map(products.map((p) => [p.id, p]));
  const next: WeeklySchedule = {
    mon: { ...schedule.mon, am: [...schedule.mon.am], pm: [...schedule.mon.pm] },
    tue: { ...schedule.tue, am: [...schedule.tue.am], pm: [...schedule.tue.pm] },
    wed: { ...schedule.wed, am: [...schedule.wed.am], pm: [...schedule.wed.pm] },
    thu: { ...schedule.thu, am: [...schedule.thu.am], pm: [...schedule.thu.pm] },
    fri: { ...schedule.fri, am: [...schedule.fri.am], pm: [...schedule.fri.pm] },
    sat: { ...schedule.sat, am: [...schedule.sat.am], pm: [...schedule.sat.pm] },
    sun: { ...schedule.sun, am: [...schedule.sun.am], pm: [...schedule.sun.pm] },
  };

  const hasSlotConflict = (slotIds: string[]) =>
    slotIds.some((id) => {
      const other = byId.get(id);
      if (!other) return false;
      return evaluateProductPair(product, other).some(
        (ev) => ev.severity === "conflict"
      );
    });

  const isStrongActive =
    product.category === "retinoid" ||
    product.category === "exfoliant" ||
    product.actives.includes("tretinoin") ||
    product.actives.includes("aha") ||
    product.actives.includes("bha");

  if (isStrongActive) {
    let added = 0;
    const preferredOrder: DayOfWeek[] = [
      "tue",
      "fri",
      "wed",
      "sat",
      "mon",
      "thu",
      "sun",
    ];
    for (const day of preferredOrder) {
      if (added >= 2) break;
      if (!hasSlotConflict(next[day].pm) && !next[day].pm.includes(product.id)) {
        next[day].pm.push(product.id);
        added += 1;
      }
    }
    return next;
  }

  for (const { id: day } of DAYS_OF_WEEK) {
    if (
      (product.preferredTime === "am" || product.preferredTime === "both") &&
      !hasSlotConflict(next[day].am) &&
      !next[day].am.includes(product.id)
    ) {
      next[day].am.push(product.id);
    }
    if (
      (product.preferredTime === "pm" || product.preferredTime === "both") &&
      !hasSlotConflict(next[day].pm) &&
      !next[day].pm.includes(product.id)
    ) {
      next[day].pm.push(product.id);
    }
  }
  return next;
}

export default function HomePage() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>("today");
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [widgetModalOpen, setWidgetModalOpen] = useState(false);

  const { dayOfWeek: todayDay, dateStr: todayDateStr } = useMemo(
    () => getTodayInfo(),
    []
  );

  useEffect(() => {
    let mounted = true;
    loadAppData().then((loaded) => {
      if (mounted) setData(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const commit = (updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveAppData(next);
      return next;
    });
  };

  const analysis = useMemo(() => {
    if (!data) {
      return {
        score: 100,
        conflicts: [],
        cautions: [],
        synergies: [],
        productStatus: {},
      };
    }
    return analyzeRoutine(data.products, data.schedule);
  }, [data]);

  if (!data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-alabaster">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-pulse rounded-2xl bg-sage-500/20" />
          <p className="mt-3 text-xs font-medium text-mutedInk">
            Loading your skincare cadence…
          </p>
        </div>
      </main>
    );
  }

  const todayLog: DailyLog = data.logs[todayDateStr] ?? {
    date: todayDateStr,
    amCompleted: [],
    pmCompleted: [],
  };

  const handleToggleStep = (time: TimeOfDay, productId: string) => {
    commit((prev) => {
      const log = prev.logs[todayDateStr] ?? {
        date: todayDateStr,
        amCompleted: [],
        pmCompleted: [],
      };
      const key = time === "am" ? "amCompleted" : "pmCompleted";
      const list = log[key];
      const nextList = list.includes(productId)
        ? list.filter((id) => id !== productId)
        : [...list, productId];
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [todayDateStr]: { ...log, [key]: nextList },
        },
      };
    });
  };

  const handleSetSkinStatus = (skinStatus: SkinStatus) => {
    commit((prev) => {
      const log = prev.logs[todayDateStr] ?? {
        date: todayDateStr,
        amCompleted: [],
        pmCompleted: [],
      };
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [todayDateStr]: { ...log, skinStatus },
        },
      };
    });
  };

  const handleUpdateDayNote = (dateStr: string, notes: string) => {
    commit((prev) => {
      const log = prev.logs[dateStr] ?? {
        date: dateStr,
        amCompleted: [],
        pmCompleted: [],
      };
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [dateStr]: { ...log, notes },
        },
      };
    });
  };

  const handleToggleRecoveryOverride = () => {
    commit((prev) => {
      const log = prev.logs[todayDateStr] ?? {
        date: todayDateStr,
        amCompleted: [],
        pmCompleted: [],
      };
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [todayDateStr]: {
            ...log,
            recoveryOverride: !log.recoveryOverride,
          },
        },
      };
    });
  };

  const handleToggleProductInSlot = (
    day: DayOfWeek,
    time: TimeOfDay,
    productId: string
  ) => {
    commit((prev) => {
      const current = prev.schedule[day][time];
      const nextIds = current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId];
      return {
        ...prev,
        schedule: {
          ...prev.schedule,
          [day]: { ...prev.schedule[day], [time]: nextIds },
        },
        settings: { ...prev.settings, activeTemplateId: undefined },
      };
    });
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = SCHEDULE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    commit((prev) => ({
      ...prev,
      schedule: tpl.buildSchedule(prev.products),
      settings: {
        ...prev.settings,
        activeTemplateId: tpl.id,
        sandwichMethod: tpl.sandwichDefault,
      },
    }));
  };

  const handleSaveProduct = (product: Product, autoSchedule: boolean) => {
    commit((prev) => {
      const exists = prev.products.some((p) => p.id === product.id);
      const nextProducts = exists
        ? prev.products.map((p) => (p.id === product.id ? product : p))
        : [product, ...prev.products];
      const nextSchedule =
        !exists && autoSchedule
          ? smartScheduleNewProduct(product, nextProducts, prev.schedule)
          : prev.schedule;
      return {
        ...prev,
        products: nextProducts,
        schedule: nextSchedule,
      };
    });
    setScanModalOpen(false);
    setEditingProduct(null);
  };

  const handleDeleteProduct = (productId: string) => {
    if (
      !window.confirm(
        "Remove this product from your Shelf and weekly schedule?"
      )
    ) {
      return;
    }
    commit((prev) => {
      const nextSchedule = { ...prev.schedule };
      for (const { id: day } of DAYS_OF_WEEK) {
        nextSchedule[day] = {
          ...nextSchedule[day],
          am: nextSchedule[day].am.filter((id) => id !== productId),
          pm: nextSchedule[day].pm.filter((id) => id !== productId),
        };
      }
      return {
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
        schedule: nextSchedule,
      };
    });
  };

  const handleApplyFix = (fix: FixAction) => {
    commit((prev) => ({
      ...prev,
      schedule: applyCompatibilityFix(prev.schedule, fix),
    }));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    commit((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleReplaceAllData = (next: AppData) => {
    setData(next);
    void saveAppData(next);
  };

  const handleResetDemo = () => {
    const fresh = createInitialAppData();
    fresh.settings.geminiApiKey = data.settings.geminiApiKey;
    fresh.settings.googleClientId = data.settings.googleClientId;
    handleReplaceAllData(fresh);
  };

  return (
    <div className="min-h-dvh bg-alabaster">
      {/* Sticky Top App Header */}
      <header className="sticky top-0 z-20 border-b border-stoneBorder/70 bg-alabaster/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 pb-3 pt-1">
          <div className="flex items-center gap-2.5">
            <img
              src="/icon.svg"
              alt="Cadence"
              className="h-8 w-8 rounded-xl shadow-sm"
            />
            <div>
              <h1 className="text-base font-bold leading-none tracking-tight text-ink">
                Cadence
              </h1>
              <p className="mt-0.5 text-[10px] font-medium text-mutedInk">
                Skincare & Compatibility
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setScanModalOpen(true);
              }}
              aria-label="Scan or add product"
              className="inline-flex items-center gap-1 rounded-full bg-sage-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm active:scale-95 transition-transform"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              Scan
            </button>
            <button
              type="button"
              onClick={() => setWidgetModalOpen(true)}
              aria-label="iPhone Home Screen Widget"
              title="iPhone Widget"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stoneBorder bg-white text-mutedInk hover:text-ink"
            >
              <Smartphone className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings, Google Calendar and Drive sync"
              title="Settings & Sync"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stoneBorder bg-white text-mutedInk hover:text-ink"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-md px-4 pb-28 pt-4">
        {activeTab === "today" && (
          <TodayView
            products={data.products}
            schedule={data.schedule}
            todayDay={todayDay}
            todayDateStr={todayDateStr}
            todayLog={todayLog}
            sandwichMethod={data.settings.sandwichMethod}
            analysis={analysis}
            onToggleStep={handleToggleStep}
            onSetSkinStatus={handleSetSkinStatus}
            onToggleRecoveryOverride={handleToggleRecoveryOverride}
            onOpenCheck={() => setActiveTab("check")}
            onOpenWeek={() => setActiveTab("week")}
          />
        )}

        {activeTab === "week" && (
          <WeekView
            products={data.products}
            schedule={data.schedule}
            todayDay={todayDay}
            sandwichMethod={data.settings.sandwichMethod}
            activeTemplateId={data.settings.activeTemplateId}
            analysis={analysis}
            onToggleProductInSlot={handleToggleProductInSlot}
            onApplyTemplate={handleApplyTemplate}
            onToggleSandwichMethod={() =>
              handleUpdateSettings({
                sandwichMethod: !data.settings.sandwichMethod,
              })
            }
          />
        )}

        {activeTab === "progress" && (
          <ProgressView
            products={data.products}
            schedule={data.schedule}
            logs={data.logs}
            startedRetinoidDate={data.settings.startedRetinoidDate}
            onUpdateDayNote={handleUpdateDayNote}
          />
        )}

        {activeTab === "shelf" && (
          <ShelfView
            products={data.products}
            analysis={analysis}
            onScanNew={() => {
              setEditingProduct(null);
              setScanModalOpen(true);
            }}
            onEditProduct={(prod) => {
              setEditingProduct(prod);
              setScanModalOpen(true);
            }}
            onDeleteProduct={handleDeleteProduct}
          />
        )}

        {activeTab === "check" && (
          <CheckView
            products={data.products}
            analysis={analysis}
            onApplyFix={handleApplyFix}
          />
        )}
      </main>

      {/* Bottom Tab Navigation */}
      <BottomNav
        activeTab={activeTab}
        onSelect={setActiveTab}
        conflictCount={analysis.conflicts.length}
        cautionCount={analysis.cautions.length}
      />

      {/* Scan / Edit Product Sheet */}
      {scanModalOpen && (
        <ScanProductModal
          existingShelf={data.products}
          editingProduct={editingProduct}
          geminiApiKey={data.settings.geminiApiKey}
          geminiModel={data.settings.geminiModel}
          onClose={() => {
            setScanModalOpen(false);
            setEditingProduct(null);
          }}
          onSave={handleSaveProduct}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* iPhone Widget & Checklist Sheet */}
      {widgetModalOpen && (
        <WidgetModal data={data} onClose={() => setWidgetModalOpen(false)} />
      )}

      {/* Settings, Google Calendar & Drive Sync Sheet */}
      {settingsOpen && (
        <SettingsModal
          data={data}
          onUpdateSettings={handleUpdateSettings}
          onReplaceAllData={handleReplaceAllData}
          onResetDemo={handleResetDemo}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
