"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { FixAction, Product, RoutineAnalysis } from "@/types/skincare";
import { evaluateProductPair } from "@/lib/compatibility";
import { useState } from "react";

interface CheckViewProps {
  products: Product[];
  analysis: RoutineAnalysis;
  onApplyFix: (fix: FixAction) => void;
}

export function CheckView({ products, analysis, onApplyFix }: CheckViewProps) {
  const [pairA, setPairA] = useState<string>(products[0]?.id ?? "");
  const [pairB, setPairB] = useState<string>(products[1]?.id ?? "");

  const prodA = products.find((p) => p.id === pairA);
  const prodB = products.find((p) => p.id === pairB);
  const quickPairResults =
    prodA && prodB && prodA.id !== prodB.id
      ? evaluateProductPair(prodA, prodB)
      : [];

  const scoreTone =
    analysis.score >= 85
      ? "text-sage-600 bg-sage-50 border-sage-100"
      : analysis.score >= 60
      ? "text-amberWarm-700 bg-amberWarm-50 border-amberWarm-100"
      : "text-terracotta-700 bg-terracotta-50 border-terracotta-100";

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-ink">
          Compatibility Check
        </h2>
        <p className="text-xs text-mutedInk">
          Analyzes every AM/PM session and weekly active load across your Shelf.
        </p>
      </div>

      {/* Health Score Banner */}
      <section className="flex items-center justify-between rounded-3xl border border-stoneBorder bg-white p-5 shadow-soft">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-mutedInk">
            Routine Compatibility
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {analysis.conflicts.length === 0 && analysis.cautions.length === 0
              ? "Looking balanced & conflict-free"
              : analysis.conflicts.length > 0
              ? `${analysis.conflicts.length} conflict${
                  analysis.conflicts.length > 1 ? "s" : ""
                } to resolve`
              : `${analysis.cautions.length} watch item${
                  analysis.cautions.length > 1 ? "s" : ""
                } to keep in mind`}
          </p>
          <p className="mt-0.5 text-xs text-mutedInk">
            {analysis.synergies.length} supportive pairing
            {analysis.synergies.length === 1 ? "" : "s"} active
          </p>
        </div>
        <div
          className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 ${scoreTone}`}
        >
          <span className="text-xl font-bold leading-none">
            {analysis.score}
          </span>
          <span className="mt-0.5 text-[10px] font-semibold">/100</span>
        </div>
      </section>

      {/* Conflicts Section */}
      {analysis.conflicts.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-terracotta-700">
            <ShieldAlert className="h-4 w-4" />
            High Conflicts ({analysis.conflicts.length})
          </h3>
          {analysis.conflicts.map((issue) => (
            <div
              key={issue.id}
              className="rounded-2xl border border-terracotta-100 bg-terracotta-50/70 p-4"
            >
              <p className="text-sm font-bold text-terracotta-700">
                {issue.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink/85">
                {issue.reason}
              </p>
              <p className="mt-2 text-xs font-semibold text-terracotta-700">
                Tip: {issue.recommendation}
              </p>
              {issue.fix && (
                <button
                  type="button"
                  onClick={() => onApplyFix(issue.fix!)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-terracotta-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm active:scale-95 transition-transform"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  {issue.fix.label}
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Cautions Section */}
      {analysis.cautions.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-amberWarm-700">
            <AlertTriangle className="h-4 w-4" />
            Cautions & Guardrails ({analysis.cautions.length})
          </h3>
          {analysis.cautions.map((issue) => (
            <div
              key={issue.id}
              className="rounded-2xl border border-amberWarm-100 bg-amberWarm-50/70 p-4"
            >
              <p className="text-sm font-bold text-amberWarm-700">
                {issue.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink/85">
                {issue.reason}
              </p>
              <p className="mt-2 text-xs font-semibold text-amberWarm-700">
                Tip: {issue.recommendation}
              </p>
              {issue.fix && (
                <button
                  type="button"
                  onClick={() => onApplyFix(issue.fix!)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amberWarm-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm active:scale-95 transition-transform"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  {issue.fix.label}
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Synergies Section */}
      {analysis.synergies.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-sage-700">
            <Sparkles className="h-4 w-4" />
            Great Pairings ({analysis.synergies.length})
          </h3>
          {analysis.synergies.map((syn) => (
            <div
              key={syn.id}
              className="rounded-2xl border border-sage-100 bg-sage-50/70 p-3.5"
            >
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-600" />
                <p className="text-sm font-bold text-sage-700">{syn.title}</p>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink/80">
                {syn.reason}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Interactive 2-Product Compatibility Tester */}
      {products.length >= 2 && (
        <section className="rounded-3xl border border-stoneBorder bg-white p-4 shadow-soft">
          <h3 className="text-sm font-bold text-ink">
            Quick Pair Checker
          </h3>
          <p className="mt-0.5 text-xs text-mutedInk">
            Compare any two products on your shelf to see if they can be layered
            together.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              value={pairA}
              onChange={(e) => setPairA(e.target.value)}
              className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs font-semibold text-ink"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={pairB}
              onChange={(e) => setPairB(e.target.value)}
              className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs font-semibold text-ink"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {prodA && prodB && prodA.id !== prodB.id && (
            <div className="mt-3">
              {quickPairResults.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-sage-50 p-3 text-xs font-medium text-sage-700 border border-sage-100">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-600" />
                  <span>
                    No known ingredient conflicts—these two can generally be
                    used in the same routine.
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  {quickPairResults.map((r) => (
                    <div
                      key={r.ruleKey}
                      className={`rounded-xl p-3 text-xs border ${
                        r.severity === "conflict"
                          ? "bg-terracotta-50 border-terracotta-100 text-terracotta-700"
                          : r.severity === "caution"
                          ? "bg-amberWarm-50 border-amberWarm-100 text-amberWarm-700"
                          : "bg-sage-50 border-sage-100 text-sage-700"
                      }`}
                    >
                      <p className="font-bold">{r.title}</p>
                      <p className="mt-0.5 opacity-90">{r.recommendation}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-2xl bg-alabaster px-3 py-2.5 text-[11px] text-mutedInk border border-stoneBorder/70">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          Educational routine guide only—compatibility flags highlight common
          dermatological pairing rules and do not replace medical advice from
          your dermatologist.
        </p>
      </div>
    </div>
  );
}
