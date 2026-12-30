"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Moon,
  Sparkles,
  Sun,
  TrendingUp,
} from "lucide-react";
import {
  DAYS_OF_WEEK,
  DailyLog,
  DayOfWeek,
  Product,
  SkinStatus,
  WeeklySchedule,
} from "@/types/skincare";
import { isRetinoid } from "@/lib/ingredients";

interface ProgressViewProps {
  products: Product[];
  schedule: WeeklySchedule;
  logs: Record<string, DailyLog>;
  startedRetinoidDate?: string;
  onUpdateDayNote: (dateStr: string, notes: string) => void;
}

const SKIN_EMOJI: Record<SkinStatus, { emoji: string; label: string }> = {
  great: { emoji: "✨", label: "Calm" },
  dry: { emoji: "🏜️", label: "Dry" },
  peeling: { emoji: "🩹", label: "Peeling" },
  redness: { emoji: "🌡️", label: "Redness" },
  stinging: { emoji: "⚡", label: "Stinging" },
  breakout: { emoji: "🫧", label: "Breakout" },
};

function toDateStr(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getDayOfWeekId(year: number, monthIndex: number, day: number): DayOfWeek {
  const jsDay = new Date(year, monthIndex, day).getDay();
  const map: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return map[jsDay];
}

export function ProgressView({
  products,
  schedule,
  logs,
  startedRetinoidDate,
  onUpdateDayNote,
}: ProgressViewProps) {
  const now = useMemo(() => new Date(), []);
  const todayStr = toDateStr(now.getFullYear(), now.getMonth(), now.getDate());

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const retinoidIds = useMemo(
    () => new Set(products.filter((p) => isRetinoid(p.actives)).map((p) => p.id)),
    [products]
  );

  // Current consecutive streak up to today (or yesterday)
  const currentStreak = useMemo(() => {
    let streak = 0;
    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    for (let i = 0; i < 365; i++) {
      const ds = toDateStr(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      const log = logs[ds];
      const didAny =
        log && (log.amCompleted.length > 0 || log.pmCompleted.length > 0);
      if (didAny) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [logs, now]);

  // Weeks on retinoid/tretinoin
  const retinoidWeekNumber = useMemo(() => {
    if (!startedRetinoidDate) return 1;
    const start = new Date(startedRetinoidDate + "T00:00:00");
    const diffDays = Math.max(
      0,
      Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
    );
    return Math.floor(diffDays / 7) + 1;
  }, [startedRetinoidDate, now]);

  // Build 6-month trend data (oldest -> newest)
  const sixMonthTrend = useMemo(() => {
    const items: {
      key: string;
      shortLabel: string;
      year: number;
      month: number;
      loggedDays: number;
      retinoidNights: number;
      consistencyPct: number;
      calmPct: number | null;
    }[] = [];

    for (let offset = 5; offset >= 0; offset--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const y = dt.getFullYear();
      const m = dt.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const elapsedDays =
        y === now.getFullYear() && m === now.getMonth()
          ? now.getDate()
          : daysInMonth;

      let loggedDays = 0;
      let retinoidNights = 0;
      let statusTotal = 0;
      let calmDays = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const ds = toDateStr(y, m, d);
        const log = logs[ds];
        if (!log) continue;
        if (log.amCompleted.length > 0 || log.pmCompleted.length > 0) {
          loggedDays += 1;
        }
        if (
          !log.recoveryOverride &&
          log.pmCompleted.some((id) => retinoidIds.has(id))
        ) {
          retinoidNights += 1;
        }
        if (log.skinStatus) {
          statusTotal += 1;
          if (log.skinStatus === "great") calmDays += 1;
        }
      }

      items.push({
        key: `${y}-${m}`,
        shortLabel: dt.toLocaleDateString("en-US", { month: "short" }),
        year: y,
        month: m,
        loggedDays,
        retinoidNights,
        consistencyPct:
          elapsedDays > 0
            ? Math.min(100, Math.round((loggedDays / elapsedDays) * 100))
            : 0,
        calmPct:
          statusTotal > 0 ? Math.round((calmDays / statusTotal) * 100) : null,
      });
    }
    return items;
  }, [logs, now, retinoidIds]);

  // Selected month stats + calendar grid
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" }
  );

  const monthData = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday-first grid offset (0=Mon..6=Sun)
    const leadingBlanks = (firstDay.getDay() + 6) % 7;

    let completedSessions = 0;
    let totalExpectedSessions = 0;
    let retinoidNights = 0;
    let calmCount = 0;
    let statusCount = 0;

    const cells: {
      day: number;
      dateStr: string;
      amState: "none" | "partial" | "done";
      pmState: "none" | "partial" | "done";
      usedRetinoid: boolean;
      scheduledRetinoid: boolean;
      skinStatus?: SkinStatus;
      isFuture: boolean;
    }[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const ds = toDateStr(viewYear, viewMonth, d);
      const isFuture = ds > todayStr;
      const dow = getDayOfWeekId(viewYear, viewMonth, d);
      const log = logs[ds];

      const amExpected = schedule[dow]?.am.length ?? 0;
      const pmExpected = schedule[dow]?.pm.length ?? 0;
      const amDone = log?.amCompleted.length ?? 0;
      const pmDone = log?.pmCompleted.length ?? 0;

      const amState =
        amDone === 0
          ? "none"
          : amExpected > 0 && amDone >= amExpected
          ? "done"
          : "partial";
      const pmState =
        pmDone === 0
          ? "none"
          : pmExpected > 0 && pmDone >= pmExpected
          ? "done"
          : "partial";

      const usedRetinoid =
        Boolean(log) &&
        !log?.recoveryOverride &&
        (log?.pmCompleted.some((id) => retinoidIds.has(id)) ?? false);
      const scheduledRetinoid =
        schedule[dow]?.pm.some((id) => retinoidIds.has(id)) ?? false;

      if (!isFuture) {
        totalExpectedSessions += 2;
        if (amDone > 0) completedSessions += 1;
        if (pmDone > 0) completedSessions += 1;
      }
      if (usedRetinoid) retinoidNights += 1;
      if (log?.skinStatus) {
        statusCount += 1;
        if (log.skinStatus === "great") calmCount += 1;
      }

      cells.push({
        day: d,
        dateStr: ds,
        amState,
        pmState,
        usedRetinoid,
        scheduledRetinoid,
        skinStatus: log?.skinStatus,
        isFuture,
      });
    }

    return {
      leadingBlanks,
      cells,
      consistencyPct:
        totalExpectedSessions > 0
          ? Math.round((completedSessions / totalExpectedSessions) * 100)
          : 0,
      retinoidNights,
      calmPct:
        statusCount > 0 ? Math.round((calmCount / statusCount) * 100) : null,
    };
  }, [viewYear, viewMonth, logs, schedule, retinoidIds, todayStr]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectedLog = logs[selectedDate];
  const byId = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">
            Monthly Progress
          </h2>
          <p className="text-xs text-mutedInk">
            Track consistency, retinoid nights, and skin tolerance over months.
          </p>
        </div>
        <span className="rounded-full bg-twilight-50 px-3 py-1 text-[11px] font-bold text-twilight-700 border border-twilight-100">
          Week {retinoidWeekNumber}
        </span>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-stoneBorder bg-white p-3.5 shadow-soft">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-mutedInk">
            <Flame className="h-3.5 w-3.5 text-amberWarm-600" />
            Streak
          </div>
          <p className="mt-1 text-xl font-bold text-ink">
            {currentStreak}
            <span className="ml-0.5 text-xs font-medium text-mutedInk">d</span>
          </p>
        </div>

        <div className="rounded-2xl border border-stoneBorder bg-white p-3.5 shadow-soft">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-mutedInk">
            <Moon className="h-3.5 w-3.5 text-twilight-600" />
            Retinoid
          </div>
          <p className="mt-1 text-xl font-bold text-ink">
            {monthData.retinoidNights}
            <span className="ml-0.5 text-xs font-medium text-mutedInk">
              nights
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-stoneBorder bg-white p-3.5 shadow-soft">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-mutedInk">
            <Sparkles className="h-3.5 w-3.5 text-sage-600" />
            Calm Skin
          </div>
          <p className="mt-1 text-xl font-bold text-ink">
            {monthData.calmPct !== null ? `${monthData.calmPct}%` : "—"}
          </p>
        </div>
      </section>

      {/* 6-Month Consistency & Retinoid Trend Chart */}
      <section className="rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-sage-600" />
            <h3 className="text-sm font-bold text-ink">6-Month Overview</h3>
          </div>
          <span className="text-[11px] font-medium text-mutedInk">
            Consistency % • Retinoid nights
          </span>
        </div>

        <div className="mt-4 grid grid-cols-6 gap-2">
          {sixMonthTrend.map((m) => {
            const isViewing = m.year === viewYear && m.month === viewMonth;
            const barHeight = Math.max(8, Math.round((m.consistencyPct / 100) * 64));
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setViewYear(m.year);
                  setViewMonth(m.month);
                }}
                className={`flex flex-col items-center rounded-2xl p-2 transition-colors ${
                  isViewing ? "bg-sage-50 border border-sage-100" : "hover:bg-alabaster"
                }`}
              >
                <span className="text-[10px] font-bold text-ink">
                  {m.consistencyPct}%
                </span>
                <div className="mt-1.5 flex h-16 w-full items-end justify-center">
                  <div
                    className={`w-5 rounded-t-lg transition-all ${
                      m.consistencyPct > 0
                        ? isViewing
                          ? "bg-sage-600"
                          : "bg-sage-500/70"
                        : "bg-stoneBorder"
                    }`}
                    style={{ height: `${barHeight}px` }}
                  />
                </div>
                <span className="mt-1.5 text-[11px] font-semibold text-ink">
                  {m.shortLabel}
                </span>
                <span className="text-[9px] font-semibold text-twilight-600">
                  {m.retinoidNights} Rx
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Monthly Calendar Heatmap */}
      <section className="rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="rounded-xl border border-stoneBorder p-1.5 text-mutedInk hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-center">
            <h3 className="text-sm font-bold text-ink">{monthLabel}</h3>
            <p className="text-[11px] text-mutedInk">
              {monthData.consistencyPct}% routine completion
            </p>
          </div>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="rounded-xl border border-stoneBorder p-1.5 text-mutedInk hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {DAYS_OF_WEEK.map((d) => (
            <span
              key={d.id}
              className="text-[10px] font-semibold uppercase text-mutedInk"
            >
              {d.short.slice(0, 2)}
            </span>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {Array.from({ length: monthData.leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} className="h-12" />
          ))}
          {monthData.cells.map((cell) => {
            const isSelected = selectedDate === cell.dateStr;
            const isToday = cell.dateStr === todayStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                className={`relative flex h-12 flex-col items-center justify-between rounded-xl border p-1 transition-all ${
                  isSelected
                    ? "border-ink bg-ink text-white"
                    : cell.usedRetinoid
                    ? "border-twilight-100 bg-twilight-50 text-ink"
                    : isToday
                    ? "border-sage-500 bg-sage-50/50 text-ink"
                    : "border-transparent bg-alabaster/60 text-ink hover:border-stoneBorder"
                } ${cell.isFuture ? "opacity-45" : ""}`}
              >
                <div className="flex w-full items-center justify-between px-0.5">
                  <span className="text-[10px] font-bold">{cell.day}</span>
                  {cell.skinStatus && (
                    <span className="text-[10px] leading-none">
                      {SKIN_EMOJI[cell.skinStatus].emoji}
                    </span>
                  )}
                </div>

                {/* AM & PM Dots */}
                <div className="flex items-center gap-1 pb-0.5">
                  <span
                    title={`AM: ${cell.amState}`}
                    className={`h-1.5 w-1.5 rounded-full ${
                      cell.amState === "done"
                        ? "bg-amberWarm-600"
                        : cell.amState === "partial"
                        ? "bg-amberWarm-600/45"
                        : isSelected
                        ? "bg-white/25"
                        : "bg-stoneBorder"
                    }`}
                  />
                  <span
                    title={`PM: ${cell.pmState}`}
                    className={`h-1.5 w-1.5 rounded-full ${
                      cell.usedRetinoid
                        ? isSelected
                          ? "bg-twilight-100"
                          : "bg-twilight-600"
                        : cell.pmState === "done"
                        ? "bg-sage-500"
                        : cell.pmState === "partial"
                        ? "bg-sage-500/45"
                        : isSelected
                        ? "bg-white/25"
                        : "bg-stoneBorder"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-stoneBorder pt-2.5 text-[10px] text-mutedInk">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amberWarm-600" /> AM done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sage-500" /> PM done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-twilight-600" /> Retinoid night
          </span>
        </div>
      </section>

      {/* Selected Day Log & Notes */}
      <section className="space-y-2.5 rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">{selectedDate}</h3>
          {selectedLog?.skinStatus && (
            <span className="rounded-full bg-sage-50 px-2.5 py-0.5 text-xs font-semibold text-sage-700 border border-sage-100">
              {SKIN_EMOJI[selectedLog.skinStatus].emoji}{" "}
              {SKIN_EMOJI[selectedLog.skinStatus].label}
            </span>
          )}
        </div>

        {!selectedLog ||
        (selectedLog.amCompleted.length === 0 &&
          selectedLog.pmCompleted.length === 0) ? (
          <p className="text-xs text-mutedInk">
            No steps logged on this day yet. Check off steps in the Today tab to
            build your monthly history!
          </p>
        ) : (
          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <Sun className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amberWarm-600" />
              <p className="text-ink">
                <span className="font-semibold">AM:</span>{" "}
                {selectedLog.amCompleted.length > 0
                  ? selectedLog.amCompleted
                      .map((id) => byId.get(id)?.name ?? "Step")
                      .join(", ")
                  : "Not logged"}
              </p>
            </div>
            <div className="flex items-start gap-2">
              <Moon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-twilight-600" />
              <p className="text-ink">
                <span className="font-semibold">PM:</span>{" "}
                {selectedLog.pmCompleted.length > 0
                  ? selectedLog.pmCompleted
                      .map((id) => byId.get(id)?.name ?? "Step")
                      .join(", ")
                  : "Not logged"}
              </p>
            </div>
          </div>
        )}

        <div>
          <label className="text-[11px] font-semibold text-mutedInk">
            Skin Journal Note ({selectedDate})
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Slight dryness around nose after Monday retinoid; barrier moisturizer calmed it down."
            value={selectedLog?.notes ?? ""}
            onChange={(e) => onUpdateDayNote(selectedDate, e.target.value)}
            className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
          />
        </div>
      </section>
    </div>
  );
}
