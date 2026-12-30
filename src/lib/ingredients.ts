import { ActiveId, IrritantId, ProductCategory } from "@/types/skincare";

export interface ActiveMeta {
  id: ActiveId;
  label: string;
  shortLabel: string;
  group:
    | "retinoid"
    | "acid"
    | "acne"
    | "antioxidant"
    | "peptide"
    | "barrier"
    | "protection";
  irritationWeight: 0 | 1 | 2 | 3;
  photosensitizing: boolean;
  preferPmOnly?: boolean;
  description: string;
}

export const ACTIVES_CATALOG: Record<ActiveId, ActiveMeta> = {
  tretinoin: {
    id: "tretinoin",
    label: "Tretinoin (Rx Retinoid)",
    shortLabel: "Tretinoin",
    group: "retinoid",
    irritationWeight: 3,
    photosensitizing: true,
    preferPmOnly: true,
    description:
      "Prescription retinoic acid for cell turnover, acne, and photoaging. High potency; ramp up gradually at night.",
  },
  adapalene: {
    id: "adapalene",
    label: "Adapalene",
    shortLabel: "Adapalene",
    group: "retinoid",
    irritationWeight: 2,
    photosensitizing: true,
    preferPmOnly: true,
    description:
      "Targeted synthetic retinoid for acne. More photostable than tretinoin, still best used in PM.",
  },
  retinol: {
    id: "retinol",
    label: "Retinol / Retinal",
    shortLabel: "Retinol",
    group: "retinoid",
    irritationWeight: 2,
    photosensitizing: true,
    preferPmOnly: true,
    description:
      "Over-the-counter retinoid that converts to retinoic acid in skin. Best used at night.",
  },
  benzoyl_peroxide: {
    id: "benzoyl_peroxide",
    label: "Benzoyl Peroxide",
    shortLabel: "Benzoyl Peroxide",
    group: "acne",
    irritationWeight: 2,
    photosensitizing: false,
    description:
      "Antibacterial acne active. Strong oxidizer—separate from tretinoin and pure Vitamin C.",
  },
  aha: {
    id: "aha",
    label: "AHA (Glycolic / Lactic / Mandelic)",
    shortLabel: "AHA",
    group: "acid",
    irritationWeight: 2,
    photosensitizing: true,
    description:
      "Surface exfoliating acids for texture and radiance. Alternate nights with retinoids.",
  },
  bha: {
    id: "bha",
    label: "BHA (Salicylic Acid)",
    shortLabel: "BHA",
    group: "acid",
    irritationWeight: 2,
    photosensitizing: false,
    description:
      "Oil-soluble pore exfoliant for congestion and blemishes. Avoid layering with retinoids.",
  },
  pha: {
    id: "pha",
    label: "PHA (Gluconolactone)",
    shortLabel: "PHA",
    group: "acid",
    irritationWeight: 1,
    photosensitizing: false,
    description: "Gentler surface exfoliating acid with hydrating properties.",
  },
  vitamin_c_laa: {
    id: "vitamin_c_laa",
    label: "Vitamin C (L-Ascorbic Acid)",
    shortLabel: "Vit C (L-AA)",
    group: "antioxidant",
    irritationWeight: 1,
    photosensitizing: false,
    description:
      "Potent low-pH antioxidant. Ideal in AM under sunscreen; can sting if layered with retinoids.",
  },
  vitamin_c_deriv: {
    id: "vitamin_c_deriv",
    label: "Vitamin C Derivative",
    shortLabel: "Vit C Deriv",
    group: "antioxidant",
    irritationWeight: 0,
    photosensitizing: false,
    description:
      "Gentler, higher-pH Vitamin C form (e.g., THD ascorbate, SAP, MAP).",
  },
  azelaic_acid: {
    id: "azelaic_acid",
    label: "Azelaic Acid",
    shortLabel: "Azelaic Acid",
    group: "acne",
    irritationWeight: 1,
    photosensitizing: false,
    description:
      "Calms redness, hyperpigmentation, and breakouts. Pairs well in AM alongside PM retinoids.",
  },
  copper_peptides: {
    id: "copper_peptides",
    label: "Copper Peptides (GHK-Cu)",
    shortLabel: "Copper Peptides",
    group: "peptide",
    irritationWeight: 0,
    photosensitizing: false,
    description:
      "Restorative peptides sensitive to very low pH—separate from direct acids and L-Ascorbic Acid.",
  },
  hydroquinone: {
    id: "hydroquinone",
    label: "Hydroquinone",
    shortLabel: "Hydroquinone",
    group: "acne",
    irritationWeight: 2,
    photosensitizing: true,
    description:
      "Pigment-fading agent; avoid combining with benzoyl peroxide (can temporarily stain skin).",
  },
  sulfur: {
    id: "sulfur",
    label: "Sulfur",
    shortLabel: "Sulfur",
    group: "acne",
    irritationWeight: 1,
    photosensitizing: false,
    description: "Gentle blemish and oil-control active; can be drying.",
  },
  niacinamide: {
    id: "niacinamide",
    label: "Niacinamide",
    shortLabel: "Niacinamide",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description:
      "Barrier-strengthening vitamin B3 that helps buffer retinoid irritation.",
  },
  hyaluronic_acid: {
    id: "hyaluronic_acid",
    label: "Hyaluronic Acid",
    shortLabel: "Hyaluronic Acid",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description: "Humectant that draws moisture into skin. Pairs with anything.",
  },
  ceramides: {
    id: "ceramides",
    label: "Ceramides",
    shortLabel: "Ceramides",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description:
      "Skin-identical barrier lipids—essential companions when using retinoids or acids.",
  },
  panthenol: {
    id: "panthenol",
    label: "Panthenol (Vitamin B5)",
    shortLabel: "Panthenol",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description: "Soothing humectant that supports skin recovery.",
  },
  centella: {
    id: "centella",
    label: "Centella / Cica",
    shortLabel: "Centella",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description: "Calming botanical extract great for recovery nights.",
  },
  squalane: {
    id: "squalane",
    label: "Squalane",
    shortLabel: "Squalane",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description: "Lightweight barrier emollient that reduces flakiness.",
  },
  peptides: {
    id: "peptides",
    label: "Peptides",
    shortLabel: "Peptides",
    group: "peptide",
    irritationWeight: 0,
    photosensitizing: false,
    description: "Hydrating and barrier-supporting amino acid chains.",
  },
  glycerin: {
    id: "glycerin",
    label: "Glycerin",
    shortLabel: "Glycerin",
    group: "barrier",
    irritationWeight: 0,
    photosensitizing: false,
    description: "Gold-standard gentle humectant for all routines.",
  },
  spf: {
    id: "spf",
    label: "Broad-Spectrum SPF",
    shortLabel: "SPF",
    group: "protection",
    irritationWeight: 0,
    photosensitizing: false,
    description:
      "Daily UV protection—non-negotiable when using retinoids or exfoliating acids.",
  },
};

export const IRRITANTS_CATALOG: Record<
  IrritantId,
  { id: IrritantId; label: string; description: string }
> = {
  fragrance: {
    id: "fragrance",
    label: "Fragrance / Parfum",
    description: "Can trigger stinging on sensitised or retinizing skin.",
  },
  essential_oils: {
    id: "essential_oils",
    label: "Essential Oils",
    description: "Aromatic oils (citrus, lavender, peppermint) can irritate.",
  },
  drying_alcohol: {
    id: "drying_alcohol",
    label: "Denatured Alcohol",
    description: "High amounts can strip lipids and worsen retinoid peeling.",
  },
  physical_scrub: {
    id: "physical_scrub",
    label: "Physical Scrub / Beads",
    description: "Abrasive exfoliation can damage an already fragile barrier.",
  },
  witch_hazel: {
    id: "witch_hazel",
    label: "Witch Hazel",
    description: "Astringent that can be drying alongside strong actives.",
  },
};

export const CATEGORY_META: Record<
  ProductCategory,
  { label: string; order: number; shortLabel: string }
> = {
  cleanser: { label: "Cleanser", shortLabel: "Cleanse", order: 1 },
  toner: { label: "Toner", shortLabel: "Tone", order: 2 },
  exfoliant: { label: "Exfoliant", shortLabel: "Exfoliate", order: 3 },
  serum: { label: "Serum", shortLabel: "Serum", order: 4 },
  essence: { label: "Essence", shortLabel: "Essence", order: 5 },
  treatment: { label: "Treatment", shortLabel: "Treat", order: 6 },
  retinoid: { label: "Retinoid", shortLabel: "Retinoid", order: 7 },
  moisturizer: { label: "Moisturizer", shortLabel: "Moisturize", order: 8 },
  oil: { label: "Face Oil / Balm", shortLabel: "Seal", order: 9 },
  sunscreen: { label: "Sunscreen (SPF)", shortLabel: "SPF", order: 10 },
  other: { label: "Other", shortLabel: "Other", order: 11 },
};

const ACTIVE_PATTERNS: { id: ActiveId; pattern: RegExp }[] = [
  {
    id: "tretinoin",
    pattern: /\b(tretinoin|retinoic acid|retin-?a|altreno|renova|tazarotene|trifarotene)\b/i,
  },
  { id: "adapalene", pattern: /\b(adapalene|differin)\b/i },
  {
    id: "retinol",
    pattern: /\b(retinol|retinaldehyde|retinal\b|hydroxypinacolone retinoate|granactive retinoid|retinyl palmitate)\b/i,
  },
  { id: "benzoyl_peroxide", pattern: /\b(benzoyl peroxide|panoxyl)\b/i },
  {
    id: "aha",
    pattern: /\b(glycolic acid|lactic acid|mandelic acid|malic acid|tartaric acid|alpha hydroxy|aha\b)\b/i,
  },
  {
    id: "bha",
    pattern: /\b(salicylic acid|beta hydroxy|bha\b|betaine salicylate)\b/i,
  },
  {
    id: "pha",
    pattern: /\b(gluconolactone|lactobionic acid|polyhydroxy|pha\b)\b/i,
  },
  {
    id: "vitamin_c_laa",
    pattern: /\b(l-?ascorbic acid|(?<!ethyl\s|magnesium\s|sodium\s|tetrahexyldecyl\s)ascorbic acid)\b/i,
  },
  {
    id: "vitamin_c_deriv",
    pattern: /\b(ascorbyl glucoside|sodium ascorbyl phosphate|magnesium ascorbyl phosphate|3-o-ethyl ascorbic|tetrahexyldecyl ascorbate|thd ascorbate)\b/i,
  },
  {
    id: "azelaic_acid",
    pattern: /\b(azelaic acid|potassium azeloyl diglycinate)\b/i,
  },
  {
    id: "copper_peptides",
    pattern: /\b(copper tripeptide-?1|copper peptides?|ghk-?cu|bis\(tripeptide-1\) copper)\b/i,
  },
  { id: "hydroquinone", pattern: /\bhydroquinone\b/i },
  { id: "sulfur", pattern: /\b(colloidal sulfur|sulfur\b)\b/i },
  { id: "niacinamide", pattern: /\b(niacinamide|nicotinamide)\b/i },
  {
    id: "hyaluronic_acid",
    pattern: /\b(hyaluronic acid|sodium hyaluronate|hydrolyzed hyaluronic)\b/i,
  },
  {
    id: "ceramides",
    pattern: /\b(ceramide\s?(np|ap|eop|ng|ns|eos)?|ceramides|phytosphingosine)\b/i,
  },
  { id: "panthenol", pattern: /\b(panthenol|d-?panthenol|vitamin b5)\b/i },
  {
    id: "centella",
    pattern: /\b(centella asiatica|madecassoside|asiaticoside|cica\b)\b/i,
  },
  { id: "squalane", pattern: /\bsqualane\b/i },
  {
    id: "peptides",
    pattern: /\b(palmitoyl tripeptide|matrixyl|argireline|acetyl hexapeptide|peptides?)\b/i,
  },
  { id: "glycerin", pattern: /\bglycerin\b/i },
  {
    id: "spf",
    pattern: /\b(spf\s?\d+|broad[\s-]spectrum|sunscreen|zinc oxide|titanium dioxide|avobenzone|homosalate|octocrylene|octisalate|tinosorb|uvinul|mexoryl)\b/i,
  },
];

const IRRITANT_PATTERNS: { id: IrritantId; pattern: RegExp }[] = [
  { id: "fragrance", pattern: /\b(fragrance|parfum|aroma)\b/i },
  {
    id: "essential_oils",
    pattern: /\b(essential oil|lavandula|lavender oil|peppermint oil|citrus limon|limonene|linalool|eucalyptus|tea tree oil)\b/i,
  },
  {
    id: "drying_alcohol",
    pattern: /\b(alcohol denat|denatured alcohol|sd alcohol|isopropyl alcohol)\b/i,
  },
  {
    id: "physical_scrub",
    pattern: /\b(walnut shell|apricot scrub|exfoliating scrub|microbeads|pumice)\b/i,
  },
  { id: "witch_hazel", pattern: /\b(witch hazel|hamamelis virginiana)\b/i },
];

export function extractIngredientsFromText(text: string): {
  actives: ActiveId[];
  irritants: IrritantId[];
  suggestedCategory: ProductCategory;
  suggestedTime: "am" | "pm" | "both";
} {
  const actives: ActiveId[] = [];
  const irritants: IrritantId[] = [];

  for (const { id, pattern } of ACTIVE_PATTERNS) {
    if (pattern.test(text)) {
      actives.push(id);
    }
  }

  // Avoid double-tagging generic peptides if copper_peptides was already matched alone
  const dedupedActives = actives.filter(
    (id) => !(id === "peptides" && actives.includes("copper_peptides") && !/\b(matrixyl|argireline|palmitoyl|hexapeptide)\b/i.test(text))
  );

  for (const { id, pattern } of IRRITANT_PATTERNS) {
    if (pattern.test(text)) {
      irritants.push(id);
    }
  }

  const lower = text.toLowerCase();
  let suggestedCategory: ProductCategory = "other";

  if (dedupedActives.includes("spf") || /\bsunscreen|sunblock|spf\b/.test(lower)) {
    suggestedCategory = "sunscreen";
  } else if (
    dedupedActives.includes("tretinoin") ||
    dedupedActives.includes("adapalene") ||
    dedupedActives.includes("retinol")
  ) {
    suggestedCategory = "retinoid";
  } else if (/\bcleanser|face wash|facial wash|cleansing gel|cleansing balm|foaming wash\b/.test(lower)) {
    suggestedCategory = "cleanser";
  } else if (/\bmoisturiz|cream|lotion|balm|gel-cream|emulsion\b/.test(lower)) {
    suggestedCategory = "moisturizer";
  } else if (
    dedupedActives.includes("aha") ||
    dedupedActives.includes("bha") ||
    /\bexfoliant|peel|exfoliating\b/.test(lower)
  ) {
    suggestedCategory = "exfoliant";
  } else if (/\bessence\b/.test(lower)) {
    suggestedCategory = "essence";
  } else if (/\btoner|mist\b/.test(lower)) {
    suggestedCategory = "toner";
  } else if (/\bserum|ampoule|concentrate|drops\b/.test(lower)) {
    suggestedCategory = "serum";
  } else if (
    dedupedActives.includes("benzoyl_peroxide") ||
    dedupedActives.includes("azelaic_acid") ||
    dedupedActives.includes("hydroquinone")
  ) {
    suggestedCategory = "treatment";
  }

  let suggestedTime: "am" | "pm" | "both" = "both";
  if (
    suggestedCategory === "sunscreen" ||
    dedupedActives.includes("vitamin_c_laa")
  ) {
    suggestedTime = "am";
  } else if (
    dedupedActives.includes("tretinoin") ||
    dedupedActives.includes("adapalene") ||
    dedupedActives.includes("retinol") ||
    dedupedActives.includes("aha")
  ) {
    suggestedTime = "pm";
  }

  return {
    actives: dedupedActives,
    irritants,
    suggestedCategory,
    suggestedTime,
  };
}

export function getProductIrritationScore(actives: ActiveId[], irritants: IrritantId[]): number {
  const activeWeight = actives.reduce(
    (max, id) => Math.max(max, ACTIVES_CATALOG[id]?.irritationWeight ?? 0),
    0
  );
  const irritantBump = irritants.some((i) => i === "physical_scrub" || i === "drying_alcohol")
    ? 1
    : 0;
  return activeWeight + irritantBump;
}

export function isRetinoid(actives: ActiveId[]): boolean {
  return (
    actives.includes("tretinoin") ||
    actives.includes("adapalene") ||
    actives.includes("retinol")
  );
}

export function isDirectAcid(actives: ActiveId[]): boolean {
  return actives.includes("aha") || actives.includes("bha");
}

export function isBarrierSupportive(actives: ActiveId[]): boolean {
  return (
    actives.includes("ceramides") ||
    actives.includes("niacinamide") ||
    actives.includes("hyaluronic_acid") ||
    actives.includes("panthenol") ||
    actives.includes("centella") ||
    actives.includes("squalane")
  );
}
