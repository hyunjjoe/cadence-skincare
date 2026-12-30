"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Moon, Sparkles, Sun } from "lucide-react";
import { AppData, DayOfWeek, Product, TimeOfDay } from "@/types/skincare";
import { loadAppData, saveAppData } from "@/lib/db";
import {
  getNightFocusLabel,
  sortProductsInRoutineOrder,
} from "@/lib/compatibility";
import { isDirectAcid, isRetinoid } from "@/lib/ingredients";

function getTodayInfo(): { dayOfWeek: DayOfWeek; dateStr: string } {
  const now = new Date();
  const map: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return { dayOfWeek: map[now.getDay()], dateStr: `${y}-${m}-${d}` };
}

export default function WidgetChecklistPage() {
  const [data, setData] = useState<AppData | null>(null);
  const [time, setTime] = useState<TimeOfDay>(() =>
    new Date().getHours() < 16 ? "am" : "pm"
  );

  const { dayOfWeek: todayDay, dateStr: todayDateStr } = useMemo(
    () => getTodayInfo(),
    []
  );

  useEffect(() => {
    loadAppData().then(setData);
  }, []);

  if (!data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-alabaster p-4">
        <p className="text-xs font-medium text-mutedInk">Loading widget…</p>
      </main>
    );
  }

  const byId = new Map(data.products.map((p) => [p.id, p]));
  const todayLog = data.logs[todayDateStr] ?? {
    date: todayDateStr,
    amCompleted: [],
    pmCompleted: [],
  };

  const rawProducts = (data.schedule[todayDay]?.[time] ?? [])
    .map((id) => byId.get(id))
    .filter((p): p is Product => Boolean(p));

  const slotProducts = sortProductsInRoutineOrder(
    time === "pm" && todayLog.recoveryOverride
      ? rawProducts.filter(
          (p) =>
            !isRetinoid(p.actives) &&
            !isDirectAcid(p.actives) &&
            !p.actives.includes("benzoyl_peroxide")
        )
      : rawProducts
  );

  const completedIds =
    time === "am" ? todayLog.amCompleted : todayLog.pmCompleted;
  const doneCount = slotProducts.filter((p) => completedIds.includes(p.id)).length;
  const focus =
    time === "pm"
      ? getNightFocusLabel(slotProducts)
      : { label: "AM Protect", tone: "standard" as const };

  const toggleStep = (productId: string) => {
    const key = time === "am" ? "amCompleted" : "pmCompleted";
    const list = todayLog[key];
    const nextList = list.includes(productId)
      ? list.filter((id) => id !== productId)
      : [...list, productId];
    const nextData: AppData = {
      ...data,
      logs: {
        ...data.logs,
        [todayDateStr]: { ...todayLog, [key]: nextList },
      },
    };
    setData(nextData);
    void saveAppData(nextData);
  };

  return (
    <main className="flex min-h-dvh items-start justify-center bg-alabaster px-3 py-4 pt-safe pb-safe">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-stoneBorder bg-white shadow-soft">
        {/* Compact Widget Header */}
        <div
          className={`flex items-center justify-between px-4 py-3 ${
            time === "am"
              ? "bg-gradient-to-r from-[#FFFDF9] to-[#F7F1E5] border-b border-stoneBorder"
              : "bg-gradient-to-r from-[#232B45] to-[#374576] text-white"
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span className="text-xs font-bold uppercase tracking-wider">
                {focus.label}
              </span>
            </div>
            <p
              className={`mt-0.5 text-[11px] ${
                time === "am" ? "text-mutedInk" : "text-white/75"
              }`}
            >
              {doneCount}/{slotProducts.length} complete
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTime(time === "am" ? "pm" : "am")}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                time === "am"
                  ? "bg-white text-ink border border-stoneBorder"
                  : "bg-white/15 text-white"
              }`}
            >
              {time === "am" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amberWarm-600" /> AM
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> PM
                </>
              )}
            </button>
            <Link
              href="/"
              className={`rounded-xl p-1.5 ${
                time === "am"
                  ? "bg-white text-mutedInk border border-stoneBorder"
                  : "bg-white/15 text-white"
              }`}
              title="Open full Cadence app"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Compact Interactive Checklist */}
        <div className="divide-y divide-stoneBorder/70">
          {slotProducts.map((p, idx) => {
            const done = completedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleStep(p.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-alabaster"
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    done
                      ? "border-sage-500 bg-sage-500 text-white"
                      : "border-[#D5CFC4] text-mutedInk"
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                  ) : (
                    <span className="text-[11px] font-bold">{idx + 1}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-semibold ${
                      done ? "text-sage-700 line-through" : "text-ink"
                    }`}
                  >
                    {p.name}
                  </p>
                  {(p.amount || p.waitMinutes) && (
                    <p className="truncate text-[11px] text-mutedInk">
                      {[
                        p.amount,
                        p.waitMinutes ? `Wait ${p.waitMinutes}m (dry skin)` : null,
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}
