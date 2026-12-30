import { describe, expect, it } from "vitest";
import {
  analyzeRoutine,
  applyCompatibilityFix,
  evaluateProductPair,
  sortProductsInRoutineOrder,
} from "@/lib/compatibility";
import { generateRoutineIcs } from "@/lib/googleCalendar";
import { createInitialAppData } from "@/lib/templates";
import { extractIngredientsFromText } from "@/lib/ingredients";
import { Product, WeeklySchedule } from "@/types/skincare";

const makeProduct = (overrides: Partial<Product>): Product => ({
  id: overrides.id ?? "p-" + Math.random().toString(36).slice(2, 7),
  name: overrides.name ?? "Test Product",
  brand: overrides.brand ?? "Test Brand",
  category: overrides.category ?? "serum",
  actives: overrides.actives ?? [],
  irritants: overrides.irritants ?? [],
  preferredTime: overrides.preferredTime ?? "both",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const emptySchedule = (): WeeklySchedule => ({
  mon: { am: [], pm: [] },
  tue: { am: [], pm: [] },
  wed: { am: [], pm: [] },
  thu: { am: [], pm: [] },
  fri: { am: [], pm: [] },
  sat: { am: [], pm: [] },
  sun: { am: [], pm: [] },
});

describe("extractIngredientsFromText", () => {
  it("extracts tretinoin and recommends PM retinoid", () => {
    const res = extractIngredientsFromText(
      "Tretinoin Cream USP 0.025% topical retinoid"
    );
    expect(res.actives).toContain("tretinoin");
    expect(res.suggestedCategory).toBe("retinoid");
    expect(res.suggestedTime).toBe("pm");
  });

  it("extracts INCI barrier ingredients and irritants", () => {
    const res = extractIngredientsFromText(
      "Aqua, Glycerin, Niacinamide, Ceramide NP, Sodium Hyaluronate, Alcohol Denat., Parfum"
    );
    expect(res.actives).toEqual(
      expect.arrayContaining(["glycerin", "niacinamide", "ceramides", "hyaluronic_acid"])
    );
    expect(res.irritants).toEqual(
      expect.arrayContaining(["drying_alcohol", "fragrance"])
    );
  });
});

describe("evaluateProductPair", () => {
  const tret = makeProduct({
    id: "tret",
    name: "Tretinoin 0.025%",
    category: "retinoid",
    actives: ["tretinoin"],
  });
  const bp = makeProduct({
    id: "bp",
    name: "PanOxyl 4% Wash",
    category: "cleanser",
    actives: ["benzoyl_peroxide"],
  });
  const bha = makeProduct({
    id: "bha",
    name: "2% BHA Liquid Exfoliant",
    category: "exfoliant",
    actives: ["bha"],
  });
  const vitC = makeProduct({
    id: "vitc",
    name: "15% L-Ascorbic Acid Serum",
    category: "serum",
    actives: ["vitamin_c_laa"],
  });
  const copper = makeProduct({
    id: "copper",
    name: "Copper Peptides 1%",
    category: "serum",
    actives: ["copper_peptides"],
  });
  const spf = makeProduct({
    id: "spf",
    name: "SPF 50 Fluid",
    category: "sunscreen",
    actives: ["spf"],
  });
  const cream = makeProduct({
    id: "cream",
    name: "Ceramide Cream",
    category: "moisturizer",
    actives: ["ceramides", "glycerin"],
  });

  it("flags Tretinoin + Benzoyl Peroxide as conflict", () => {
    const res = evaluateProductPair(tret, bp);
    expect(res.some((r) => r.severity === "conflict")).toBe(true);
  });

  it("flags Tretinoin + BHA as conflict", () => {
    const res = evaluateProductPair(tret, bha);
    expect(res.some((r) => r.severity === "conflict")).toBe(true);
  });

  it("flags Copper Peptides + Vitamin C (L-AA) as conflict", () => {
    const res = evaluateProductPair(copper, vitC);
    expect(res.some((r) => r.severity === "conflict")).toBe(true);
  });

  it("flags Vitamin C (L-AA) + SPF as synergy", () => {
    const res = evaluateProductPair(vitC, spf);
    expect(res.some((r) => r.severity === "synergy")).toBe(true);
  });

  it("flags Tretinoin + Ceramide Cream as barrier synergy", () => {
    const res = evaluateProductPair(tret, cream);
    expect(res.some((r) => r.severity === "synergy")).toBe(true);
  });
});

describe("analyzeRoutine & applyCompatibilityFix", () => {
  it("detects retinoid in AM and fixes it by moving to PM", () => {
    const tret = makeProduct({
      id: "tret",
      name: "Tretinoin",
      category: "retinoid",
      actives: ["tretinoin"],
    });
    const spf = makeProduct({
      id: "spf",
      name: "Daily SPF",
      category: "sunscreen",
      actives: ["spf"],
    });
    const sched = emptySchedule();
    sched.mon.am = ["tret", "spf"];
    sched.tue.am = ["spf"];
    sched.wed.am = ["spf"];
    sched.thu.am = ["spf"];
    sched.fri.am = ["spf"];
    sched.sat.am = ["spf"];
    sched.sun.am = ["spf"];

    const analysis = analyzeRoutine([tret, spf], sched);
    expect(analysis.conflicts).toHaveLength(1);
    expect(analysis.conflicts[0].fix).toBeDefined();

    const fixedSchedule = applyCompatibilityFix(
      sched,
      analysis.conflicts[0].fix!
    );
    const recheck = analyzeRoutine([tret, spf], fixedSchedule);
    expect(recheck.conflicts).toHaveLength(0);
    expect(fixedSchedule.mon.pm).toContain("tret");
  });

  it("flags missing SPF guardrail when using photosensitizing actives", () => {
    const tret = makeProduct({
      id: "tret",
      name: "Tretinoin",
      category: "retinoid",
      actives: ["tretinoin"],
    });
    const spf = makeProduct({
      id: "spf",
      name: "Daily SPF",
      category: "sunscreen",
      actives: ["spf"],
    });
    const sched = emptySchedule();
    sched.mon.pm = ["tret"];

    const analysis = analyzeRoutine([tret, spf], sched);
    const spfCaution = analysis.cautions.find(
      (c) => c.id === "guardrail-missing-spf"
    );
    expect(spfCaution).toBeDefined();
    expect(spfCaution?.fix?.type).toBe("add_to_all_am");

    const fixed = applyCompatibilityFix(sched, spfCaution!.fix!);
    const recheck = analyzeRoutine([tret, spf], fixed);
    expect(
      recheck.cautions.find((c) => c.id === "guardrail-missing-spf")
    ).toBeUndefined();
  });
});

describe("starter routine & calendar ICS export", () => {
  it("orders AM, Recovery PM, and Sandwich Retinoid PM cleanly", () => {
    const initial = createInitialAppData();
    const byId = new Map(initial.products.map((p) => [p.id, p]));
    const monAm = sortProductsInRoutineOrder(
      initial.schedule.mon.am.map((id) => byId.get(id)!).filter(Boolean)
    );
    const monPm = sortProductsInRoutineOrder(
      initial.schedule.mon.pm.map((id) => byId.get(id)!).filter(Boolean)
    );
    const tuePm = sortProductsInRoutineOrder(
      initial.schedule.tue.pm.map((id) => byId.get(id)!).filter(Boolean)
    );
    expect(monAm.map((p) => p.id)).toEqual([
      "prod-gentle-cleanser",
      "prod-am-vitc",
      "prod-barrier-moisturizer",
      "prod-daily-spf",
    ]);
    expect(monPm.map((p) => p.id)).toEqual([
      "prod-gentle-cleanser",
      "prod-retinoid",
      "prod-barrier-moisturizer",
    ]);
    expect(tuePm.map((p) => p.id)).toEqual([
      "prod-gentle-cleanser",
      "prod-soothing-serum",
      "prod-barrier-moisturizer",
    ]);
    expect(monAm.every((p) => Boolean(p.amount) && Boolean(p.howToApply))).toBe(true);
  });

  it("generates a separate recurring calendar .ics with steps and amounts", () => {
    const initial = createInitialAppData();
    const ics = generateRoutineIcs(
      initial.products,
      initial.schedule,
      initial.settings
    );
    expect(ics).toContain("X-WR-CALNAME:Skincare Routine (Cadence)");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO");
    expect(ics).toContain("Tretinoin Night");
    expect(ics).toContain("Pea-sized");
  });
});
