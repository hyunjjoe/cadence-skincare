import {
  ActiveId,
  CompatibilityIssue,
  DAYS_OF_WEEK,
  DayOfWeek,
  FixAction,
  Product,
  RoutineAnalysis,
  TimeOfDay,
  WeeklySchedule,
} from "@/types/skincare";
import {
  ACTIVES_CATALOG,
  CATEGORY_META,
  isBarrierSupportive,
  isDirectAcid,
  isRetinoid,
} from "@/lib/ingredients";

interface PairRuleResult {
  ruleKey: string;
  severity: "conflict" | "caution" | "synergy";
  title: string;
  reason: string;
  recommendation: string;
  preferFix?: "move_b_am" | "move_a_am" | "remove_b" | "remove_a";
}

function hasAny(actives: ActiveId[], target: ActiveId[]): boolean {
  return target.some((id) => actives.includes(id));
}

/**
 * Evaluates compatibility between two distinct products when used in the SAME session.
 */
export function evaluateProductPair(a: Product, b: Product): PairRuleResult[] {
  const results: PairRuleResult[] = [];
  const aRet = isRetinoid(a.actives);
  const bRet = isRetinoid(b.actives);

  // 1. Multiple retinoids stacked
  if (aRet && bRet) {
    results.push({
      ruleKey: "double_retinoid",
      severity: "conflict",
      title: "Multiple retinoids in one session",
      reason: `${a.name} and ${b.name} both contain retinoids. Stacking retinoids adds irritation without meaningful extra benefit.`,
      recommendation:
        "Use only one retinoid per routine (e.g., keep prescription tretinoin and retire the over-the-counter retinol).",
      preferFix: a.actives.includes("tretinoin") ? "remove_b" : "remove_a",
    });
  }

  // 2. Retinoid + Benzoyl Peroxide
  const aBp = a.actives.includes("benzoyl_peroxide");
  const bBp = b.actives.includes("benzoyl_peroxide");
  if ((aRet && bBp) || (bRet && aBp)) {
    const retProduct = aRet ? a : b;
    const bpProduct = aBp ? a : b;
    const isTret = retProduct.actives.includes("tretinoin");
    results.push({
      ruleKey: "retinoid_bp",
      severity: "conflict",
      title: isTret
        ? "Tretinoin + Benzoyl Peroxide conflict"
        : "Retinoid + Benzoyl Peroxide conflict",
      reason: isTret
        ? `${bpProduct.name} can oxidize and degrade non-microsphere tretinoin (${retProduct.name}) while sharply increasing dryness and irritation.`
        : `Layering ${bpProduct.name} with ${retProduct.name} significantly increases dryness, peeling, and barrier irritation.`,
      recommendation: `Use ${bpProduct.name} in your morning (AM) routine and keep ${retProduct.name} at night (PM).`,
      preferFix: aBp ? "move_a_am" : "move_b_am",
    });
  }

  // 3. Retinoid + Direct Exfoliating Acids (AHA / BHA)
  const aAcid = isDirectAcid(a.actives);
  const bAcid = isDirectAcid(b.actives);
  if ((aRet && bAcid) || (bRet && aAcid)) {
    const retProduct = aRet ? a : b;
    const acidProduct = aAcid ? a : b;
    results.push({
      ruleKey: "retinoid_acid",
      severity: "conflict",
      title: "Retinoid + Exfoliating Acid layered together",
      reason: `Combining ${acidProduct.name} (AHA/BHA) with ${retProduct.name} in the same routine risks over-exfoliation, stinging, and moisture-barrier damage.`,
      recommendation: `Use ${acidProduct.name} on alternate (non-retinoid) nights—or pause acids completely during your first 4–6 weeks on a new retinoid.`,
      preferFix: aAcid ? "remove_a" : "remove_b",
    });
  }

  // 4. Pure Vitamin C (L-Ascorbic Acid) + Benzoyl Peroxide
  const aVitC = a.actives.includes("vitamin_c_laa");
  const bVitC = b.actives.includes("vitamin_c_laa");
  if ((aVitC && bBp) || (bVitC && aBp)) {
    const vitCProduct = aVitC ? a : b;
    const bpProduct = aBp ? a : b;
    results.push({
      ruleKey: "vitc_bp",
      severity: "conflict",
      title: "Vitamin C (L-AA) + Benzoyl Peroxide oxidation",
      reason: `${bpProduct.name} is an oxidizer and can oxidize L-Ascorbic Acid in ${vitCProduct.name}, reducing efficacy and irritating skin.`,
      recommendation:
        "Use them on alternate mornings or move one to a separate time of day.",
      preferFix: aBp ? "remove_a" : "remove_b",
    });
  }

  // 5. Hydroquinone + Benzoyl Peroxide
  const aHq = a.actives.includes("hydroquinone");
  const bHq = b.actives.includes("hydroquinone");
  if ((aHq && bBp) || (bHq && aBp)) {
    results.push({
      ruleKey: "hq_bp",
      severity: "conflict",
      title: "Hydroquinone + Benzoyl Peroxide conflict",
      reason:
        "Combining benzoyl peroxide with hydroquinone can cause temporary dark skin staining and excess irritation.",
      recommendation:
        "Separate benzoyl peroxide and hydroquinone into different times of day.",
      preferFix: aBp ? "move_a_am" : "move_b_am",
    });
  }

  // 6. Copper Peptides + Direct Acids or Pure Vitamin C
  const aCu = a.actives.includes("copper_peptides");
  const bCu = b.actives.includes("copper_peptides");
  if (
    (aCu && (bAcid || bVitC)) ||
    (bCu && (aAcid || aVitC))
  ) {
    const cuProduct = aCu ? a : b;
    const lowPhProduct = aCu ? b : a;
    results.push({
      ruleKey: "copper_low_ph",
      severity: "conflict",
      title: "Copper Peptides + Low-pH Acid / Vitamin C",
      reason: `Low-pH formulas like ${lowPhProduct.name} can destabilize copper peptides in ${cuProduct.name} and reduce effectiveness.`,
      recommendation: `Use ${lowPhProduct.name} in AM and ${cuProduct.name} in PM (or on separate nights).`,
      preferFix: aCu ? "remove_a" : "remove_b",
    });
  }

  // 7. Pure Vitamin C (L-AA) + Retinoid (Caution — best separated AM/PM)
  if ((aVitC && bRet) || (bVitC && aRet)) {
    const vitCProduct = aVitC ? a : b;
    const retProduct = aRet ? a : b;
    results.push({
      ruleKey: "vitc_retinoid",
      severity: "caution",
      title: "Vitamin C (L-AA) + Retinoid in same session",
      reason: `Layering low-pH ${vitCProduct.name} with ${retProduct.name} can increase redness and stinging, especially while adjusting to a retinoid.`,
      recommendation: `Move ${vitCProduct.name} to your morning (AM) routine under sunscreen and keep ${retProduct.name} at night.`,
      preferFix: aVitC ? "move_a_am" : "move_b_am",
    });
  }

  // 8. Double exfoliation (separate AHA + BHA products in same slot)
  if (
    (a.actives.includes("aha") && b.actives.includes("bha")) ||
    (a.actives.includes("bha") && b.actives.includes("aha")) ||
    (a.actives.includes("aha") && b.actives.includes("aha")) ||
    (a.actives.includes("bha") && b.actives.includes("bha"))
  ) {
    results.push({
      ruleKey: "double_acid",
      severity: "caution",
      title: "Multiple exfoliating acids in one session",
      reason: `Using both ${a.name} and ${b.name} together increases the risk of over-exfoliation and tightness.`,
      recommendation:
        "Use one exfoliant per session, or alternate them on different days.",
      preferFix: "remove_b",
    });
  }

  // 9. Azelaic Acid + Retinoid (Caution for beginners)
  const aAz = a.actives.includes("azelaic_acid");
  const bAz = b.actives.includes("azelaic_acid");
  if ((aAz && bRet) || (bAz && aRet)) {
    const azProduct = aAz ? a : b;
    const retProduct = aRet ? a : b;
    results.push({
      ruleKey: "azelaic_retinoid",
      severity: "caution",
      title: "Azelaic Acid + Retinoid sensitivity watch",
      reason: `${azProduct.name} and ${retProduct.name} can work well together long-term, but layering them often causes stinging during early retinoid adjustment.`,
      recommendation: `Try using ${azProduct.name} in the morning (AM) and ${retProduct.name} at night until your skin adapts.`,
      preferFix: aAz ? "move_a_am" : "move_b_am",
    });
  }

  // 10. Physical scrub / drying alcohol paired with strong retinoid or acid
  const strongA = aRet || aAcid;
  const strongB = bRet || bAcid;
  const harshA =
    a.irritants.includes("physical_scrub") ||
    a.irritants.includes("drying_alcohol");
  const harshB =
    b.irritants.includes("physical_scrub") ||
    b.irritants.includes("drying_alcohol");

  if ((strongA && harshB) || (strongB && harshA)) {
    const harshProd = harshA ? a : b;
    const strongProd = harshA ? b : a;
    results.push({
      ruleKey: "harsh_irritant_with_active",
      severity: "caution",
      title: "Barrier stressor paired with strong active",
      reason: `${harshProd.name} contains drying alcohol or physical scrub particles, which can worsen peeling when used alongside ${strongProd.name}.`,
      recommendation:
        "Swap to a gentle, fragrance-free cleanser or moisturizer on active nights.",
    });
  }

  // 11. Synergies!
  const aSpf = a.actives.includes("spf");
  const bSpf = b.actives.includes("spf");
  if (
    ((aVitC || a.actives.includes("vitamin_c_deriv")) && bSpf) ||
    ((bVitC || b.actives.includes("vitamin_c_deriv")) && aSpf)
  ) {
    results.push({
      ruleKey: "vitc_spf_synergy",
      severity: "synergy",
      title: "Vitamin C + Broad-Spectrum SPF",
      reason: `${a.name} + ${b.name} is an antioxidant + UV shield power duo that boosts daytime photoprotection.`,
      recommendation: "Keep this pairing in your morning routine.",
    });
  }

  if (
    (aRet && isBarrierSupportive(b.actives)) ||
    (bRet && isBarrierSupportive(a.actives))
  ) {
    const retP = aRet ? a : b;
    const barP = aRet ? b : a;
    results.push({
      ruleKey: "retinoid_barrier_synergy",
      severity: "synergy",
      title: "Barrier support paired with retinoid",
      reason: `${barP.name} brings barrier-soothing ingredients (like ceramides, niacinamide, or hyaluronic acid) that buffer ${retP.name} irritation.`,
      recommendation:
        "Great match—especially effective with the moisturizer sandwich method.",
    });
  }

  return results;
}

export function sortProductsInRoutineOrder(products: Product[]): Product[] {
  return [...products].sort((a, b) => {
    const orderA = a.stepOrder ?? CATEGORY_META[a.category]?.order ?? 99;
    const orderB = b.stepOrder ?? CATEGORY_META[b.category]?.order ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.name.localeCompare(b.name);
  });
}

export function analyzeRoutine(
  products: Product[],
  schedule: WeeklySchedule
): RoutineAnalysis {
  const byId = new Map(products.map((p) => [p.id, p]));
  const conflicts: CompatibilityIssue[] = [];
  const cautions: CompatibilityIssue[] = [];
  const synergies: CompatibilityIssue[] = [];

  const productSeverity: Record<string, "great" | "caution" | "conflict"> = {};
  for (const p of products) {
    productSeverity[p.id] = "great";
  }

  const markSeverity = (ids: string[], level: "caution" | "conflict") => {
    for (const id of ids) {
      if (level === "conflict") {
        productSeverity[id] = "conflict";
      } else if (productSeverity[id] !== "conflict") {
        productSeverity[id] = "caution";
      }
    }
  };

  const seenSynergies = new Set<string>();
  const strongPmNightDays: DayOfWeek[] = [];
  let usesPhotosensitizingActive = false;
  let daysWithSpf = 0;

  for (const { id: day, short: dayShort } of DAYS_OF_WEEK) {
    const slotData = schedule[day];
    if (!slotData) continue;

    for (const time of ["am", "pm"] as TimeOfDay[]) {
      const slotProducts = slotData[time]
        .map((pid) => byId.get(pid))
        .filter((p): p is Product => Boolean(p));

      // Check SPF presence in AM
      if (time === "am" && slotProducts.some((p) => p.actives.includes("spf") || p.category === "sunscreen")) {
        daysWithSpf += 1;
      }

      // Check individual timing rules
      for (const p of slotProducts) {
        if (p.actives.some((act) => ACTIVES_CATALOG[act]?.photosensitizing)) {
          usesPhotosensitizingActive = true;
        }
        // Retinoids in AM
        if (time === "am" && isRetinoid(p.actives)) {
          const isTret = p.actives.includes("tretinoin");
          conflicts.push({
            id: `timing-retinoid-am-${day}-${p.id}`,
            severity: "conflict",
            scope: "timing",
            title: `${p.name} scheduled in morning (${dayShort} AM)`,
            reason: isTret
              ? "Tretinoin degrades in UV light and increases sun sensitivity, so it should only be applied at night."
              : "Retinoids are best applied at night to preserve stability and minimize daytime sun sensitivity.",
            recommendation: `Move ${p.name} to your evening (PM) routine.`,
            productIds: [p.id],
            day,
            time: "am",
            fix: {
              type: "move_to_slot",
              productId: p.id,
              fromDay: day,
              fromTime: "am",
              toDay: day,
              toTime: "pm",
              label: `Move to ${dayShort} PM`,
            },
          });
          markSeverity([p.id], "conflict");
        }

        // Sunscreen in PM
        if (time === "pm" && (p.category === "sunscreen" || p.actives.includes("spf"))) {
          cautions.push({
            id: `timing-spf-pm-${day}-${p.id}`,
            severity: "caution",
            scope: "timing",
            title: `Sunscreen scheduled at night (${dayShort} PM)`,
            reason: `${p.name} isn't needed overnight and can feel heavy or clog pores while you sleep.`,
            recommendation: `Remove ${p.name} from ${dayShort} PM.`,
            productIds: [p.id],
            day,
            time: "pm",
            fix: {
              type: "remove_from_slot",
              productId: p.id,
              day,
              time: "pm",
              label: `Remove from ${dayShort} PM`,
            },
          });
        }
      }

      // Track strong irritation PM nights
      if (
        time === "pm" &&
        slotProducts.some(
          (p) =>
            isRetinoid(p.actives) ||
            isDirectAcid(p.actives) ||
            p.actives.includes("benzoyl_peroxide")
        )
      ) {
        strongPmNightDays.push(day);
      }

      // Pairwise checks within the same slot
      for (let i = 0; i < slotProducts.length; i++) {
        for (let j = i + 1; j < slotProducts.length; j++) {
          const a = slotProducts[i];
          const b = slotProducts[j];
          const evals = evaluateProductPair(a, b);

          for (const ev of evals) {
            if (ev.severity === "synergy") {
              const synKey = `${ev.ruleKey}-${[a.id, b.id].sort().join("-")}`;
              if (!seenSynergies.has(synKey)) {
                seenSynergies.add(synKey);
                synergies.push({
                  id: `syn-${synKey}`,
                  severity: "synergy",
                  scope: "same_session",
                  title: ev.title,
                  reason: ev.reason,
                  recommendation: ev.recommendation,
                  productIds: [a.id, b.id],
                  day,
                  time,
                });
              }
              continue;
            }

            let fix: FixAction | undefined;
            if (ev.preferFix === "move_a_am" && time === "pm") {
              fix = {
                type: "move_to_slot",
                productId: a.id,
                fromDay: day,
                fromTime: "pm",
                toDay: day,
                toTime: "am",
                label: `Move ${a.name} to ${dayShort} AM`,
              };
            } else if (ev.preferFix === "move_b_am" && time === "pm") {
              fix = {
                type: "move_to_slot",
                productId: b.id,
                fromDay: day,
                fromTime: "pm",
                toDay: day,
                toTime: "am",
                label: `Move ${b.name} to ${dayShort} AM`,
              };
            } else if (ev.preferFix === "remove_a") {
              fix = {
                type: "remove_from_slot",
                productId: a.id,
                day,
                time,
                label: `Remove ${a.name} from ${dayShort} ${time.toUpperCase()}`,
              };
            } else if (ev.preferFix === "remove_b") {
              fix = {
                type: "remove_from_slot",
                productId: b.id,
                day,
                time,
                label: `Remove ${b.name} from ${dayShort} ${time.toUpperCase()}`,
              };
            }

            const issue: CompatibilityIssue = {
              id: `${ev.ruleKey}-${day}-${time}-${a.id}-${b.id}`,
              severity: ev.severity,
              scope: "same_session",
              title: `${ev.title} (${dayShort} ${time.toUpperCase()})`,
              reason: ev.reason,
              recommendation: ev.recommendation,
              productIds: [a.id, b.id],
              day,
              time,
              fix,
            };

            if (ev.severity === "conflict") {
              conflicts.push(issue);
              markSeverity([a.id, b.id], "conflict");
            } else {
              cautions.push(issue);
              markSeverity([a.id, b.id], "caution");
            }
          }
        }
      }
    }
  }

  // Weekly load check: consecutive strong active nights without recovery
  const dayIndexes = DAYS_OF_WEEK.map((d) => d.id);
  let maxStreak = 0;
  let currentStreak = 0;
  for (const dayId of [...dayIndexes, ...dayIndexes.slice(0, 2)]) {
    if (strongPmNightDays.includes(dayId)) {
      currentStreak += 1;
      maxStreak = Math.max(maxStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }
  const uniqueStrongCount = strongPmNightDays.length;
  if (uniqueStrongCount >= 6) {
    cautions.push({
      id: "weekly-load-high",
      severity: "caution",
      scope: "weekly_load",
      title: `Heavy active schedule (${uniqueStrongCount} nights/week)`,
      reason:
        "Using strong actives (retinoids, acids, or benzoyl peroxide) nearly every night leaves little barrier recovery time—especially when starting tretinoin.",
      recommendation:
        "Consider keeping 1–2 Barrier Recovery nights per week until your skin shows zero dryness or peeling.",
      productIds: [],
    });
  } else if (maxStreak >= 4 && uniqueStrongCount < 6) {
    cautions.push({
      id: "weekly-streak-back-to-back",
      severity: "caution",
      scope: "weekly_load",
      title: `${maxStreak} strong active nights in a row`,
      reason:
        "Clustering strong active nights back-to-back raises irritation risk compared to spacing them evenly with recovery nights.",
      recommendation:
        "Spread your retinoid or exfoliant nights across the week (e.g., Mon / Wed / Fri).",
      productIds: [],
    });
  }

  // AM SPF Guardrail when using photosensitizing actives
  if (usesPhotosensitizingActive && daysWithSpf < 7) {
    const spfProduct = products.find(
      (p) => p.category === "sunscreen" || p.actives.includes("spf")
    );
    cautions.push({
      id: "guardrail-missing-spf",
      severity: "caution",
      scope: "guardrail",
      title:
        daysWithSpf === 0
          ? "No morning sunscreen (SPF) scheduled"
          : `Sunscreen scheduled ${daysWithSpf}/7 mornings`,
      reason:
        "Your routine includes photosensitizing actives (like tretinoin, retinol, or AHAs), which make skin more vulnerable to UV irritation and dark spots.",
      recommendation: spfProduct
        ? `Schedule ${spfProduct.name} every morning (AM).`
        : "Add a broad-spectrum SPF 30+ sunscreen to your Shelf and morning routine.",
      productIds: spfProduct ? [spfProduct.id] : [],
      fix: spfProduct
        ? {
            type: "add_to_all_am",
            productId: spfProduct.id,
            label: `Add ${spfProduct.name} to all AM`,
          }
        : undefined,
    });
  }

  // Compute score
  const penalty = Math.min(
    85,
    conflicts.length * 22 + cautions.length * 8
  );
  const bonus = Math.min(5, synergies.length * 2);
  const score = Math.max(15, Math.min(100, 100 - penalty + (conflicts.length === 0 ? bonus : 0)));

  return {
    score,
    conflicts,
    cautions,
    synergies,
    productStatus: productSeverity,
  };
}

export function applyCompatibilityFix(
  schedule: WeeklySchedule,
  fix: FixAction
): WeeklySchedule {
  const next: WeeklySchedule = {
    mon: { ...schedule.mon, am: [...schedule.mon.am], pm: [...schedule.mon.pm] },
    tue: { ...schedule.tue, am: [...schedule.tue.am], pm: [...schedule.tue.pm] },
    wed: { ...schedule.wed, am: [...schedule.wed.am], pm: [...schedule.wed.pm] },
    thu: { ...schedule.thu, am: [...schedule.thu.am], pm: [...schedule.thu.pm] },
    fri: { ...schedule.fri, am: [...schedule.fri.am], pm: [...schedule.fri.pm] },
    sat: { ...schedule.sat, am: [...schedule.sat.am], pm: [...schedule.sat.pm] },
    sun: { ...schedule.sun, am: [...schedule.sun.am], pm: [...schedule.sun.pm] },
  };

  if (fix.type === "move_to_slot") {
    next[fix.fromDay][fix.fromTime] = next[fix.fromDay][fix.fromTime].filter(
      (id) => id !== fix.productId
    );
    if (!next[fix.toDay][fix.toTime].includes(fix.productId)) {
      next[fix.toDay][fix.toTime].push(fix.productId);
    }
  } else if (fix.type === "remove_from_slot") {
    next[fix.day][fix.time] = next[fix.day][fix.time].filter(
      (id) => id !== fix.productId
    );
  } else if (fix.type === "add_to_all_am") {
    for (const { id: day } of DAYS_OF_WEEK) {
      if (!next[day].am.includes(fix.productId)) {
        next[day].am.push(fix.productId);
      }
    }
  } else if (fix.type === "remove_from_all_am") {
    for (const { id: day } of DAYS_OF_WEEK) {
      next[day].am = next[day].am.filter((id) => id !== fix.productId);
    }
  }

  return next;
}

/**
 * Checks a single candidate product against all existing products on the shelf,
 * useful on the Confirm & Edit screen right after scanning a bottle!
 */
export function checkProductAgainstShelf(
  candidate: Product,
  shelf: Product[]
): {
  conflicts: { other: Product; title: string; recommendation: string }[];
  cautions: { other: Product; title: string; recommendation: string }[];
  synergies: { other: Product; title: string }[];
} {
  const conflicts: { other: Product; title: string; recommendation: string }[] = [];
  const cautions: { other: Product; title: string; recommendation: string }[] = [];
  const synergies: { other: Product; title: string }[] = [];

  for (const other of shelf) {
    if (other.id === candidate.id) continue;
    const evals = evaluateProductPair(candidate, other);
    for (const ev of evals) {
      if (ev.severity === "conflict") {
        conflicts.push({
          other,
          title: ev.title,
          recommendation: ev.recommendation,
        });
      } else if (ev.severity === "caution") {
        cautions.push({
          other,
          title: ev.title,
          recommendation: ev.recommendation,
        });
      } else {
        synergies.push({ other, title: ev.title });
      }
    }
  }

  return { conflicts, cautions, synergies };
}

export function getNightFocusLabel(
  pmProducts: Product[]
): { label: string; tone: "retinoid" | "exfoliant" | "recovery" | "standard" } {
  if (pmProducts.some((p) => isRetinoid(p.actives))) {
    const hasTret = pmProducts.some((p) => p.actives.includes("tretinoin"));
    return {
      label: hasTret ? "Tretinoin Night" : "Retinoid Night",
      tone: "retinoid",
    };
  }
  if (pmProducts.some((p) => isDirectAcid(p.actives))) {
    return { label: "Exfoliation Night", tone: "exfoliant" };
  }
  if (pmProducts.some((p) => hasAny(p.actives, ["benzoyl_peroxide", "azelaic_acid"]))) {
    return { label: "Treatment Night", tone: "standard" };
  }
  return { label: "Barrier Recovery", tone: "recovery" };
}
