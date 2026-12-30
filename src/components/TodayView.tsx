"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Moon,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  DAYS_OF_WEEK,
  DailyLog,
  DayOfWeek,
  Product,
  RoutineAnalysis,
  SkinStatus,
  TimeOfDay,
  WeeklySchedule,
} from "@/types/skincare";
import {
  getNightFocusLabel,
  sortProductsInRoutineOrder,
} from "@/lib/compatibility";
import {
  ACTIVES_CATALOG,
  CATEGORY_META,
  isDirectAcid,
  isRetinoid,
} from "@/lib/ingredients";

interface TodayViewProps {
  products: Product[];
  schedule: WeeklySchedule;
  todayDay: DayOfWeek;
  todayDateStr: string;
  todayLog: DailyLog;
  sandwichMethod: boolean;
  analysis: RoutineAnalysis;
  onToggleStep: (time: TimeOfDay, productId: string) => void;
  onSetSkinStatus: (status: SkinStatus) => void;
  onToggleRecoveryOverride: () => void;
  onOpenCheck: () => void;
  onOpenWeek: () => void;
}

const SKIN_STATUS_OPTIONS: { id: SkinStatus; label: string; emoji: string }[] = [
  { id: "great", label: "Calm", emoji: "✨" },
  { id: "dry", label: "Dry", emoji: "🏜️" },
  { id: "peeling", label: "Peeling", emoji: "🩹" },
  { id: "redness", label: "Red", emoji: "🌡️" },
  { id: "stinging", label: "Stinging", emoji: "⚡" },
  { id: "breakout", label: "Breakout", emoji: "🫧" },
];

export function TodayView({
  products,
  schedule,
  todayDay,
  todayDateStr,
  todayLog,
  sandwichMethod,
  analysis,
  onToggleStep,
  onSetSkinStatus,
  onToggleRecoveryOverride,
  onOpenCheck,
  onOpenWeek,
}: TodayViewProps) {
  const defaultTime: TimeOfDay = new Date().getHours() < 16 ? "am" : "pm";
  const [time, setTime] = useState<TimeOfDay>(defaultTime);
  const [showAllHowTo, setShowAllHowTo] = useState(true);
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});

  const byId = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const dayMeta = DAYS_OF_WEEK.find((d) => d.id === todayDay)!;
  const rawIds = schedule[todayDay]?.[time] ?? [];

  const slotProducts = useMemo(() => {
    const resolved = rawIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p));

    const filtered =
      time === "pm" && todayLog.recoveryOverride
        ? resolved.filter(
            (p) =>
              !isRetinoid(p.actives) &&
              !isDirectAcid(p.actives) &&
              !p.actives.includes("benzoyl_peroxide")
          )
        : resolved;

    return sortProductsInRoutineOrder(filtered);
  }, [rawIds, byId, time, todayLog.recoveryOverride]);

  const pmAllProducts = useMemo(
    () =>
      (schedule[todayDay]?.pm ?? [])
        .map((id) => byId.get(id))
        .filter((p): p is Product => Boolean(p)),
    [schedule, todayDay, byId]
  );

  const nightFocus = todayLog.recoveryOverride
    ? { label: "Recovery Override", tone: "recovery" as const }
    : getNightFocusLabel(pmAllProducts);

  const hasRetinoidTonight =
    time === "pm" &&
    !todayLog.recoveryOverride &&
    slotProducts.some((p) => isRetinoid(p.actives));
  const primaryMoisturizer = slotProducts.find(
    (p) => p.category === "moisturizer"
  );
  const showSandwichHint =
    sandwichMethod && hasRetinoidTonight && Boolean(primaryMoisturizer);

  // Build display steps: on Sandwich Tretinoin nights, insert an explicit checkable Base Buffer step right before Tretinoin!
  const displaySteps = useMemo(() => {
    const items: {
      stepKey: string;
      checkId: string;
      product: Product;
      sandwichRole?: "buffer" | "seal";
    }[] = [];

    for (const p of slotProducts) {
      if (showSandwichHint && isRetinoid(p.actives) && primaryMoisturizer) {
        items.push({
          stepKey: `${primaryMoisturizer.id}__sandwich_buffer`,
          checkId: `${primaryMoisturizer.id}__sandwich_buffer`,
          product: {
            ...primaryMoisturizer,
            name: `${primaryMoisturizer.name} (Sandwich Base Buffer)`,
            amount: "Thin pea-sized layer",
            waitMinutes: 15,
            howToApply:
              "Apply a very thin, even layer right after cleansing & drying to buffer retinoid irritation. Wait 15–20 min until completely dry to the touch before applying your retinoid.",
          },
          sandwichRole: "buffer",
        });
      }

      if (showSandwichHint && primaryMoisturizer && p.id === primaryMoisturizer.id) {
        items.push({
          stepKey: p.id,
          checkId: p.id,
          product: {
            ...p,
            name: `${p.name} (Sandwich Top Seal)`,
            howToApply:
              "Wait 5–10 min after your retinoid settles, then press a comfortable layer over face (extra on dry or flaky areas) to seal in moisture overnight.",
          },
          sandwichRole: "seal",
        });
      } else {
        items.push({
          stepKey: p.id,
          checkId: p.id,
          product: p,
        });
      }
    }

    return items;
  }, [slotProducts, showSandwichHint, primaryMoisturizer]);

  const completedIds =
    time === "am" ? todayLog.amCompleted : todayLog.pmCompleted;
  const completedCount = displaySteps.filter((s) =>
    completedIds.includes(s.checkId)
  ).length;
  const totalCount = displaySteps.length;
  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const slotConflicts = analysis.conflicts.filter(
    (c) => c.day === todayDay && c.time === time
  );

  const formattedDate = useMemo(() => {
    const [y, m, d] = todayDateStr.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }, [todayDateStr]);

  const toggleExpand = (productId: string) => {
    setExpandedStepIds((prev) => ({
      ...prev,
      [productId]: !(prev[productId] ?? showAllHowTo),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Hero Summary Card */}
      <section
        className={`rounded-3xl p-5 shadow-soft transition-colors ${
          time === "am"
            ? "bg-gradient-to-br from-[#FFFDF9] via-white to-[#F7F1E5] border border-stoneBorder"
            : "bg-gradient-to-br from-[#232B45] via-[#2C3658] to-[#374576] text-white"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p
              className={`text-xs font-semibold uppercase tracking-wider ${
                time === "am" ? "text-amberWarm-600" : "text-twilight-100"
              }`}
            >
              {dayMeta.label} • {formattedDate}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">
              {time === "am" ? "Morning Routine" : "Evening Routine"}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              time === "am"
                ? "bg-amberWarm-50 text-amberWarm-700 border border-amberWarm-100"
                : nightFocus.tone === "retinoid"
                ? "bg-white/15 text-white border border-white/20"
                : nightFocus.tone === "exfoliant"
                ? "bg-amberWarm-600/30 text-amberWarm-100 border border-amberWarm-100/30"
                : "bg-sage-500/30 text-sage-100 border border-sage-100/30"
            }`}
          >
            {time === "am" ? (
              <>
                <Sun className="h-3.5 w-3.5" /> Protect & Hydrate
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" /> {nightFocus.label}
              </>
            )}
          </span>
        </div>

        {/* AM / PM Segmented Toggle */}
        <div
          className={`mt-4 grid grid-cols-2 rounded-2xl p-1 ${
            time === "am" ? "bg-[#EFECE6]" : "bg-white/10"
          }`}
        >
          <button
            type="button"
            onClick={() => setTime("am")}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              time === "am"
                ? "bg-white text-ink shadow-sm"
                : "text-white/75 hover:text-white"
            }`}
          >
            <Sun className="h-4 w-4 text-amberWarm-600" />
            Day (AM)
          </button>
          <button
            type="button"
            onClick={() => setTime("pm")}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              time === "pm"
                ? "bg-white text-twilight-700 shadow-sm"
                : "text-mutedInk hover:text-ink"
            }`}
          >
            <Moon className="h-4 w-4 text-twilight-600" />
            Night (PM)
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className={time === "am" ? "text-mutedInk" : "text-white/75"}>
              {completedCount} of {totalCount} steps complete
            </span>
            <span className="font-semibold">{progressPct}%</span>
          </div>
          <div
            className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ${
              time === "am" ? "bg-[#EAE5DC]" : "bg-white/15"
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                time === "am" ? "bg-sage-500" : "bg-sage-100"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Conflict Alert Banner */}
      {slotConflicts.length > 0 && (
        <button
          type="button"
          onClick={onOpenCheck}
          className="flex w-full items-start gap-3 rounded-2xl border border-terracotta-100 bg-terracotta-50 p-3.5 text-left"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-terracotta-700">
              {slotConflicts.length} compatibility conflict
              {slotConflicts.length > 1 ? "s" : ""} in this routine
            </p>
            <p className="mt-0.5 text-xs text-terracotta-700/80">
              {slotConflicts[0].title} — tap to view & auto-fix
            </p>
          </div>
        </button>
      )}

      {/* Sandwich Method Helpful Banner */}
      {showSandwichHint && (
        <div className="flex items-start gap-3 rounded-2xl border border-twilight-100 bg-twilight-50 p-3.5">
          <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-twilight-600" />
          <div className="text-xs leading-relaxed text-twilight-700">
            <span className="font-semibold">Sandwich Method Active:</span> Apply a
            thin layer of moisturizer before your retinoid, wait 15–20 min
            until dry, apply a pea-sized amount, then seal with a second layer.
          </div>
        </div>
      )}

      {/* PM Recovery Override Quick Action */}
      {time === "pm" &&
        pmAllProducts.some(
          (p) =>
            isRetinoid(p.actives) ||
            isDirectAcid(p.actives) ||
            p.actives.includes("benzoyl_peroxide")
        ) && (
          <div className="flex items-center justify-between rounded-2xl border border-stoneBorder bg-white px-4 py-3 shadow-soft">
            <div className="pr-3">
              <p className="text-xs font-semibold text-ink">
                {todayLog.recoveryOverride
                  ? "Barrier Recovery mode enabled for tonight"
                  : "Skin feeling dry, tight, or irritated?"}
              </p>
              <p className="text-[11px] text-mutedInk">
                {todayLog.recoveryOverride
                  ? "Strong actives are paused for tonight only."
                  : "Pause strong actives tonight without changing your weekly plan."}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleRecoveryOverride}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                todayLog.recoveryOverride
                  ? "bg-sage-50 text-sage-700 border border-sage-100"
                  : "bg-amberWarm-50 text-amberWarm-700 border border-amberWarm-100"
              }`}
            >
              {todayLog.recoveryOverride ? (
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </span>
              ) : (
                "Skip Actives"
              )}
            </button>
          </div>
        )}

      {/* Ordered Routine Steps with Amounts & How-To Specifics */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-mutedInk">
            Application Order
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const next = !showAllHowTo;
                setShowAllHowTo(next);
                setExpandedStepIds({});
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-mutedInk hover:text-ink"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {showAllHowTo ? "Hide how-to" : "Show how-to"}
            </button>
            <button
              type="button"
              onClick={onOpenWeek}
              className="text-xs font-semibold text-sage-600"
            >
              Edit
            </button>
          </div>
        </div>

        {displaySteps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stoneBorder bg-white p-6 text-center">
            <p className="text-sm font-medium text-ink">
              No steps scheduled for {dayMeta.short} {time.toUpperCase()}
            </p>
            <p className="mt-1 text-xs text-mutedInk">
              Add products in the Week tab to build your routine.
            </p>
          </div>
        ) : (
          displaySteps.map(({ stepKey, checkId, product, sandwichRole }, index) => {
            const done = completedIds.includes(checkId);
            const hasConflict = analysis.productStatus[product.id] === "conflict";
            const isExpanded =
              expandedStepIds[stepKey] !== undefined
                ? expandedStepIds[stepKey]
                : showAllHowTo;

            return (
              <div
                key={stepKey}
                className={`rounded-2xl border transition-all ${
                  done
                    ? "border-sage-100 bg-sage-50/70"
                    : sandwichRole
                    ? "border-twilight-100 bg-white shadow-soft"
                    : "border-stoneBorder bg-white shadow-soft"
                }`}
              >
                <div className="flex items-start gap-3 p-3.5">
                  {/* Check Circle Button */}
                  <button
                    type="button"
                    onClick={() => onToggleStep(time, checkId)}
                    aria-label={`Mark ${product.name} complete`}
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors active:scale-95 ${
                      done
                        ? "border-sage-500 bg-sage-500 text-white"
                        : "border-[#D5CFC4] bg-white text-mutedInk"
                    }`}
                  >
                    {done ? (
                      <Check className="h-4 w-4 stroke-[2.6]" />
                    ) : (
                      <span className="text-xs font-bold">{index + 1}</span>
                    )}
                  </button>

                  {/* Thumbnail */}
                  {product.photoDataUrl ? (
                    <img
                      src={product.photoDataUrl}
                      alt={product.name}
                      className="h-11 w-11 shrink-0 rounded-xl border border-stoneBorder object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-alabaster text-[10px] font-bold uppercase text-mutedInk border border-stoneBorder">
                      {sandwichRole === "buffer"
                        ? "BUF"
                        : sandwichRole === "seal"
                        ? "SEAL"
                        : CATEGORY_META[product.category]?.shortLabel.slice(0, 5)}
                    </div>
                  )}

                  {/* Details */}
                  <div className="min-w-0 flex-1">
                    <div
                      onClick={() => onToggleStep(time, checkId)}
                      className="cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-mutedInk">
                          {product.brand || CATEGORY_META[product.category]?.label}
                        </span>
                        {sandwichRole && (
                          <span className="rounded-md bg-twilight-50 px-1.5 py-0.5 text-[10px] font-semibold text-twilight-700 border border-twilight-100">
                            {sandwichRole === "buffer"
                              ? "Sandwich Step 1"
                              : "Sandwich Step 3"}
                          </span>
                        )}
                        {product.strengthNote && (
                          <span className="rounded-md bg-alabaster px-1.5 py-0.5 text-[10px] font-semibold text-ink border border-stoneBorder/70">
                            {product.strengthNote}
                          </span>
                        )}
                        {hasConflict && (
                          <AlertTriangle className="h-3.5 w-3.5 text-terracotta-600" />
                        )}
                      </div>

                      <p
                        className={`mt-0.5 text-sm font-semibold leading-snug ${
                          done ? "text-sage-700 line-through" : "text-ink"
                        }`}
                      >
                        {product.name}
                      </p>

                      {/* Amount & Wait Time Specifics Row */}
                      {(product.amount || product.waitMinutes) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {product.amount && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sage-50 px-2 py-0.5 text-[11px] font-semibold text-sage-700 border border-sage-100">
                              <Droplets className="h-3 w-3" />
                              {product.amount}
                            </span>
                          )}
                          {product.waitMinutes && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-twilight-50 px-2 py-0.5 text-[11px] font-semibold text-twilight-700 border border-twilight-100">
                              <Clock className="h-3 w-3" />
                              Wait {product.waitMinutes}m (dry skin)
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* How-to-Apply Toggle & Text */}
                    {product.howToApply && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => toggleExpand(stepKey)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-mutedInk hover:text-ink"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" /> Hide how to apply
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" /> How to apply
                            </>
                          )}
                        </button>
                        {isExpanded && (
                          <p className="mt-1 rounded-xl bg-alabaster/90 px-2.5 py-2 text-xs leading-relaxed text-ink/85 border border-stoneBorder/70">
                            {product.howToApply}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Active Pills (when collapsed or no howTo) */}
                    {!isExpanded && product.actives.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {product.actives.slice(0, 3).map((act) => (
                          <span
                            key={act}
                            className="rounded-full bg-alabaster px-2 py-0.5 text-[10px] font-medium text-mutedInk"
                          >
                            {ACTIVES_CATALOG[act]?.shortLabel ?? act}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Daily Skin Check-In */}
      <section className="rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            How does your skin feel today?
          </h3>
          <p className="text-xs text-mutedInk">
            Logged to your monthly Progress view so you can see how skin adapts.
          </p>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {SKIN_STATUS_OPTIONS.map((opt) => {
            const selected = todayLog.skinStatus === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSetSkinStatus(opt.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                  selected
                    ? "border-sage-500 bg-sage-50 text-sage-700"
                    : "border-stoneBorder bg-alabaster/60 text-mutedInk hover:text-ink"
                }`}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
