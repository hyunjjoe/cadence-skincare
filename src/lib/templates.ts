import {
  AppData,
  DAYS_OF_WEEK,
  DayOfWeek,
  Product,
  WeeklySchedule,
} from "@/types/skincare";
import { isDirectAcid, isRetinoid } from "@/lib/ingredients";

export interface ScheduleTemplate {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  sandwichDefault: boolean;
  buildSchedule: (products: Product[]) => WeeklySchedule;
}

function emptyWeek(): WeeklySchedule {
  return {
    mon: { am: [], pm: [] },
    tue: { am: [], pm: [] },
    wed: { am: [], pm: [] },
    thu: { am: [], pm: [] },
    fri: { am: [], pm: [] },
    sat: { am: [], pm: [] },
    sun: { am: [], pm: [] },
  };
}

function partitionProducts(products: Product[]) {
  const cleansers = products.filter((p) => p.category === "cleanser");
  const toners = products.filter((p) => p.category === "toner");
  const essences = products.filter((p) => p.category === "essence");
  const moisturizers = products.filter((p) => p.category === "moisturizer");
  const sunscreens = products.filter(
    (p) => p.category === "sunscreen" || p.actives.includes("spf")
  );
  const retinoids = products.filter(
    (p) => p.category === "retinoid" || isRetinoid(p.actives)
  );
  const primaryRetinoid =
    retinoids.find((p) => p.actives.includes("tretinoin")) ?? retinoids[0];
  const exfoliants = products.filter(
    (p) =>
      (p.category === "exfoliant" || isDirectAcid(p.actives)) &&
      p.id !== primaryRetinoid?.id
  );
  const vitC = products.filter(
    (p) =>
      p.actives.includes("vitamin_c_laa") ||
      p.actives.includes("vitamin_c_deriv")
  );
  const gentleSerums = products.filter(
    (p) =>
      !isRetinoid(p.actives) &&
      !isDirectAcid(p.actives) &&
      !p.actives.includes("benzoyl_peroxide") &&
      !p.actives.includes("vitamin_c_laa") &&
      (p.category === "serum" || p.category === "oil")
  );

  const baseAm = [
    ...(cleansers[0] ? [cleansers[0].id] : []),
    ...toners.filter((p) => p.preferredTime !== "pm").map((p) => p.id),
    ...(vitC[0] ? [vitC[0].id] : []),
    ...essences.filter((p) => p.preferredTime !== "pm").map((p) => p.id),
    ...(moisturizers[0] && moisturizers[0].preferredTime !== "pm"
      ? [moisturizers[0].id]
      : []),
    ...(sunscreens[0] ? [sunscreens[0].id] : []),
  ];

  const recoveryPm = [
    ...(cleansers[0] ? [cleansers[0].id] : []),
    ...toners.filter((p) => p.preferredTime !== "am").map((p) => p.id),
    ...gentleSerums.filter((p) => p.preferredTime !== "am").map((p) => p.id),
    ...essences.filter((p) => p.preferredTime !== "am").map((p) => p.id),
    ...(moisturizers[0] ? [moisturizers[0].id] : []),
  ];

  const retinoidPm = [
    ...(cleansers[0] ? [cleansers[0].id] : []),
    ...(moisturizers[0] ? [moisturizers[0].id] : []),
  ];

  return {
    baseAm: Array.from(new Set(baseAm)),
    recoveryPm: Array.from(new Set(recoveryPm)),
    retinoidPm: Array.from(new Set(retinoidPm)),
    primaryRetinoid,
    primaryExfoliant: exfoliants[0],
  };
}

function buildWithActiveDays(
  products: Product[],
  retinoidDays: DayOfWeek[],
  exfoliantDays: DayOfWeek[]
): WeeklySchedule {
  const week = emptyWeek();
  const { baseAm, recoveryPm, retinoidPm, primaryRetinoid, primaryExfoliant } =
    partitionProducts(products);

  for (const { id: day } of DAYS_OF_WEEK) {
    week[day].am = [...baseAm];
    if (primaryRetinoid && retinoidDays.includes(day)) {
      week[day].pm = Array.from(new Set([...retinoidPm, primaryRetinoid.id]));
    } else if (primaryExfoliant && exfoliantDays.includes(day)) {
      week[day].pm = Array.from(new Set([...recoveryPm, primaryExfoliant.id]));
    } else {
      week[day].pm = [...recoveryPm];
    }
  }
  return week;
}

export const SCHEDULE_TEMPLATES: ScheduleTemplate[] = [
  {
    id: "tret-beginner-2x",
    name: "Retinoid Starter (2x / week)",
    subtitle:
      "Mon & Thu nights + 5 barrier recovery nights. Ideal for Weeks 1–2.",
    badge: "Beginner",
    sandwichDefault: true,
    buildSchedule: (products) =>
      buildWithActiveDays(products, ["mon", "thu"], []),
  },
  {
    id: "tret-ramp-3x",
    name: "Retinoid Ramp-Up (3x / week)",
    subtitle:
      "Mon, Wed & Fri nights with recovery in between. Ideal for Weeks 3–6.",
    badge: "Ramp-Up",
    sandwichDefault: true,
    buildSchedule: (products) =>
      buildWithActiveDays(products, ["mon", "wed", "fri"], []),
  },
  {
    id: "tret-alternate",
    name: "Every Other Night (4x / week)",
    subtitle: "Mon, Wed, Fri & Sun retinoid nights for established tolerance.",
    badge: "Steady",
    sandwichDefault: false,
    buildSchedule: (products) =>
      buildWithActiveDays(products, ["mon", "wed", "fri", "sun"], []),
  },
  {
    id: "skin-cycling",
    name: "Classic Skin Cycling",
    subtitle:
      "Exfoliate → Retinoid → Recovery → Recovery. Balanced overall skincare.",
    badge: "Balanced",
    sandwichDefault: false,
    buildSchedule: (products) =>
      buildWithActiveDays(products, ["tue", "sat"], ["mon", "fri"]),
  },
  {
    id: "gentle-barrier",
    name: "Barrier Reset (Zero Actives)",
    subtitle:
      "Gentle cleanse, hydrate, moisturize & SPF all week to calm irritation.",
    badge: "Reset",
    sandwichDefault: false,
    buildSchedule: (products) => buildWithActiveDays(products, [], []),
  },
];

export const STARTER_PRODUCTS: Product[] = [
  {
    id: "prod-gentle-cleanser",
    name: "Gentle Hydrating Cleanser",
    brand: "Example Cleanser",
    category: "cleanser",
    actives: ["ceramides", "hyaluronic_acid", "glycerin"],
    irritants: [],
    preferredTime: "both",
    stepOrder: 1,
    amount: "Dime-sized (~1 cm)",
    howToApply:
      "Massage gently over damp face with lukewarm water for 30–45 seconds, rinse thoroughly, and pat dry with a clean towel.",
    notes: "Tap Edit or Scan to replace with your own cleanser.",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "prod-am-vitc",
    name: "Vitamin C Antioxidant Serum",
    brand: "Example AM Serum",
    category: "serum",
    actives: ["vitamin_c_laa", "hyaluronic_acid"],
    irritants: [],
    preferredTime: "am",
    strengthNote: "15% L-AA",
    stepOrder: 2,
    amount: "3–4 drops",
    howToApply:
      "Press gently into clean, dry skin in the morning before moisturizer and sunscreen to boost UV protection.",
    notes: "Best kept in AM routines; separate from PM retinoids.",
    createdAt: "2026-01-01T00:01:00.000Z",
  },
  {
    id: "prod-soothing-serum",
    name: "Soothing Peptide Serum",
    brand: "Example Recovery Serum",
    category: "serum",
    actives: ["peptides", "panthenol", "centella"],
    irritants: [],
    preferredTime: "pm",
    stepOrder: 3,
    amount: "3–4 drops",
    howToApply:
      "Pat gently onto clean skin on non-retinoid recovery nights to calm redness and support hydration.",
    createdAt: "2026-01-01T00:02:00.000Z",
  },
  {
    id: "prod-retinoid",
    name: "Tretinoin 0.025% Cream",
    brand: "Example Retinoid",
    category: "retinoid",
    actives: ["tretinoin"],
    irritants: [],
    preferredTime: "pm",
    strengthNote: "0.025%",
    stepOrder: 6,
    amount: "Pea-sized (~0.25g)",
    waitMinutes: 15,
    howToApply:
      "Wait 15–20 min until skin is 100% dry. Dot a single pea-sized amount across forehead, cheeks, and chin; spread thinly avoiding eye corners, nostrils, and mouth corners.",
    notes: "Use 2x/week to start with the moisturizer sandwich method.",
    createdAt: "2026-01-01T00:03:00.000Z",
  },
  {
    id: "prod-barrier-moisturizer",
    name: "Ceramide Barrier Moisturizer",
    brand: "Example Moisturizer",
    category: "moisturizer",
    actives: ["ceramides", "squalane", "glycerin"],
    irritants: [],
    preferredTime: "both",
    stepOrder: 7,
    amount: "Nickel-sized (~1–2 cm)",
    howToApply:
      "Press evenly over face and neck. On retinoid nights, use a thin layer before and a full layer after (sandwich method).",
    createdAt: "2026-01-01T00:04:00.000Z",
  },
  {
    id: "prod-daily-spf",
    name: "Broad-Spectrum SPF 50 Sunscreen",
    brand: "Example Sunscreen",
    category: "sunscreen",
    actives: ["spf", "niacinamide"],
    irritants: [],
    preferredTime: "am",
    strengthNote: "SPF 50+",
    stepOrder: 8,
    amount: "2-finger length (~1/4 tsp)",
    howToApply:
      "Apply two full finger-lengths evenly over face, ears, and neck as your final morning step.",
    createdAt: "2026-01-01T00:05:00.000Z",
  },
];

export function createInitialAppData(): AppData {
  const starterTemplate = SCHEDULE_TEMPLATES[0];
  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    products: STARTER_PRODUCTS,
    schedule: starterTemplate.buildSchedule(STARTER_PRODUCTS),
    logs: {},
    settings: {
      sandwichMethod: true,
      activeTemplateId: starterTemplate.id,
      geminiModel: "gemini-2.5-flash",
      amRoutineTime: "08:00",
      pmRoutineTime: "21:30",
      startedRetinoidDate: todayStr,
    },
  };
}
