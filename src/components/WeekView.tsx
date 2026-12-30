"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Droplets,
  Moon,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import {
  DAYS_OF_WEEK,
  DayOfWeek,
  Product,
  RoutineAnalysis,
  TimeOfDay,
  WeeklySchedule,
} from "@/types/skincare";
import {
  getNightFocusLabel,
  sortProductsInRoutineOrder,
} from "@/lib/compatibility";
import { ACTIVES_CATALOG, CATEGORY_META } from "@/lib/ingredients";
import { SCHEDULE_TEMPLATES } from "@/lib/templates";

interface WeekViewProps {
  products: Product[];
  schedule: WeeklySchedule;
  todayDay: DayOfWeek;
  sandwichMethod: boolean;
  activeTemplateId?: string;
  analysis: RoutineAnalysis;
  onToggleProductInSlot: (
    day: DayOfWeek,
    time: TimeOfDay,
    productId: string
  ) => void;
  onApplyTemplate: (templateId: string) => void;
  onToggleSandwichMethod: () => void;
}

export function WeekView({
  products,
  schedule,
  todayDay,
  sandwichMethod,
  activeTemplateId,
  analysis,
  onToggleProductInSlot,
  onApplyTemplate,
  onToggleSandwichMethod,
}: WeekViewProps) {
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayDay);
  const [selectedTime, setSelectedTime] = useState<TimeOfDay>("pm");
  const [showTemplates, setShowTemplates] = useState(false);

  const byId = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const orderedShelf = useMemo(
    () => sortProductsInRoutineOrder(products),
    [products]
  );

  const selectedSlotIds = schedule[selectedDay]?.[selectedTime] ?? [];
  const selectedDayMeta = DAYS_OF_WEEK.find((d) => d.id === selectedDay)!;

  return (
    <div className="space-y-4">
      {/* Header + Template Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">
            Weekly Routine
          </h2>
          <p className="text-xs text-mutedInk">
            Tap any day to adjust your AM or PM products.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowTemplates((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sage-100 bg-sage-50 px-3 py-2 text-xs font-semibold text-sage-700"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Templates
        </button>
      </div>

      {/* Collapsible Routine Templates (Tretinoin Ramp-Up, Skin Cycling, etc.) */}
      {showTemplates && (
        <section className="space-y-2 rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">
              Smart Routine Templates
            </h3>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="text-xs font-semibold text-mutedInk"
            >
              Done
            </button>
          </div>
          <p className="text-xs text-mutedInk">
            Auto-schedules your current Shelf products into a safe weekly cadence.
          </p>
          <div className="space-y-2 pt-1">
            {SCHEDULE_TEMPLATES.map((tpl) => {
              const isCurrent = activeTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onApplyTemplate(tpl.id);
                    setShowTemplates(false);
                  }}
                  className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${
                    isCurrent
                      ? "border-sage-500 bg-sage-50/70"
                      : "border-stoneBorder bg-alabaster/50 hover:bg-alabaster"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {tpl.name}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-sage-700 border border-stoneBorder">
                        {tpl.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-mutedInk">
                      {tpl.subtitle}
                    </p>
                  </div>
                  {isCurrent && (
                    <Check className="mt-1 h-4 w-4 shrink-0 text-sage-600" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 7-Day Visual AM / PM Overview Strip */}
      <section className="rounded-3xl border border-stoneBorder bg-white p-3 shadow-soft">
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS_OF_WEEK.map((d) => {
            const pmProds = (schedule[d.id]?.pm ?? [])
              .map((id) => byId.get(id))
              .filter((p): p is Product => Boolean(p));
            const amCount = schedule[d.id]?.am.length ?? 0;
            const focus = getNightFocusLabel(pmProds);
            const hasConflict = analysis.conflicts.some((c) => c.day === d.id);
            const isSelected = selectedDay === d.id;
            const isToday = todayDay === d.id;

            const dotClass =
              focus.tone === "retinoid"
                ? "bg-twilight-600"
                : focus.tone === "exfoliant"
                ? "bg-amberWarm-600"
                : focus.tone === "standard"
                ? "bg-sage-600"
                : "bg-sage-100 border border-sage-500/40";

            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDay(d.id)}
                className={`relative flex flex-col items-center rounded-2xl py-2.5 px-1 transition-all ${
                  isSelected
                    ? "bg-ink text-white shadow-sm"
                    : "bg-alabaster/70 text-ink hover:bg-alabaster"
                }`}
              >
                <span
                  className={`text-[11px] font-semibold ${
                    isSelected
                      ? "text-white/80"
                      : isToday
                      ? "text-sage-600"
                      : "text-mutedInk"
                  }`}
                >
                  {d.short}
                </span>
                <div className="mt-2 flex flex-col items-center gap-1">
                  <span
                    className={`text-[10px] font-medium ${
                      isSelected ? "text-white/75" : "text-mutedInk"
                    }`}
                  >
                    {amCount} AM
                  </span>
                  <span
                    title={focus.label}
                    className={`h-2.5 w-2.5 rounded-full ${dotClass}`}
                  />
                </div>
                {hasConflict && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-terracotta-600" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-stoneBorder pt-2.5 text-[11px] text-mutedInk">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-twilight-600" />
            Retinoid
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amberWarm-600" />
            Exfoliant
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-sage-500/40 bg-sage-100" />
            Recovery
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-terracotta-600" />
            Conflict
          </span>
        </div>
      </section>

      {/* Buffering / Sandwich Method Setting */}
      <div className="flex items-center justify-between rounded-2xl border border-stoneBorder bg-white px-4 py-3 shadow-soft">
        <div className="flex items-center gap-2.5 pr-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-twilight-50 text-twilight-600">
            <Droplets className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink">
              Moisturizer Sandwich / Buffering
            </p>
            <p className="text-[11px] text-mutedInk">
              Show buffering guide on retinoid nights to reduce peeling.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sandwichMethod}
          onClick={onToggleSandwichMethod}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            sandwichMethod ? "bg-sage-500" : "bg-[#D9D4CB]"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              sandwichMethod ? "left-[22px]" : "left-0.5"
            }`}
          />
        </button>
      </div>

      {/* Day & Slot Editor */}
      <section className="rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink">
              {selectedDayMeta.label}
            </h3>
            <p className="text-xs text-mutedInk">
              Toggle products for {selectedDayMeta.short}{" "}
              {selectedTime.toUpperCase()}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-alabaster p-1 border border-stoneBorder">
            <button
              type="button"
              onClick={() => setSelectedTime("am")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                selectedTime === "am"
                  ? "bg-white text-ink shadow-sm"
                  : "text-mutedInk"
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-amberWarm-600" />
              AM
            </button>
            <button
              type="button"
              onClick={() => setSelectedTime("pm")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                selectedTime === "pm"
                  ? "bg-twilight-600 text-white shadow-sm"
                  : "text-mutedInk"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              PM
            </button>
          </div>
        </div>

        {/* Slot conflict warning */}
        {analysis.conflicts.some(
          (c) => c.day === selectedDay && c.time === selectedTime
        ) && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-terracotta-50 px-3 py-2 text-xs font-medium text-terracotta-700 border border-terracotta-100">
            <AlertTriangle className="h-4 w-4 shrink-0 text-terracotta-600" />
            <span>
              Conflict detected in {selectedDayMeta.short}{" "}
              {selectedTime.toUpperCase()} — check the Check tab for fixes.
            </span>
          </div>
        )}

        <div className="mt-3 space-y-2">
          {orderedShelf.map((product) => {
            const active = selectedSlotIds.includes(product.id);
            const timingHint =
              product.preferredTime === "am"
                ? "Best AM"
                : product.preferredTime === "pm"
                ? "Best PM"
                : "AM / PM";

            return (
              <button
                key={product.id}
                type="button"
                onClick={() =>
                  onToggleProductInSlot(selectedDay, selectedTime, product.id)
                }
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                  active
                    ? "border-sage-500 bg-sage-50/70"
                    : "border-stoneBorder bg-alabaster/40 hover:bg-alabaster"
                }`}
              >
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    active
                      ? "border-sage-500 bg-sage-500 text-white"
                      : "border-[#CFC9BE] bg-white"
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5 stroke-[2.6]" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-ink">
                      {product.name}
                    </p>
                    <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-mutedInk border border-stoneBorder">
                      {timingHint}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-mutedInk">
                    {CATEGORY_META[product.category]?.label}
                    {product.actives.length > 0
                      ? ` • ${product.actives
                          .slice(0, 3)
                          .map((a) => ACTIVES_CATALOG[a]?.shortLabel ?? a)
                          .join(", ")}`
                      : ""}
                  </p>
                </div>
              </button>
            );
          })}

          {orderedShelf.length === 0 && (
            <div className="py-6 text-center text-xs text-mutedInk">
              <Sparkles className="mx-auto mb-1.5 h-5 w-5 text-sage-500" />
              Add products in the Shelf tab first to schedule them.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
