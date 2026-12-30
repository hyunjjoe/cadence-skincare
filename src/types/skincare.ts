export type DayOfWeek = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const DAYS_OF_WEEK: { id: DayOfWeek; short: string; label: string }[] = [
  { id: "mon", short: "Mon", label: "Monday" },
  { id: "tue", short: "Tue", label: "Tuesday" },
  { id: "wed", short: "Wed", label: "Wednesday" },
  { id: "thu", short: "Thu", label: "Thursday" },
  { id: "fri", short: "Fri", label: "Friday" },
  { id: "sat", short: "Sat", label: "Saturday" },
  { id: "sun", short: "Sun", label: "Sunday" },
];

export type TimeOfDay = "am" | "pm";

export type ProductCategory =
  | "cleanser"
  | "toner"
  | "exfoliant"
  | "serum"
  | "essence"
  | "treatment"
  | "retinoid"
  | "moisturizer"
  | "oil"
  | "sunscreen"
  | "other";

export type ActiveId =
  | "tretinoin"
  | "adapalene"
  | "retinol"
  | "benzoyl_peroxide"
  | "aha"
  | "bha"
  | "pha"
  | "vitamin_c_laa"
  | "vitamin_c_deriv"
  | "azelaic_acid"
  | "copper_peptides"
  | "hydroquinone"
  | "sulfur"
  | "niacinamide"
  | "hyaluronic_acid"
  | "ceramides"
  | "panthenol"
  | "centella"
  | "squalane"
  | "peptides"
  | "glycerin"
  | "spf";

export type IrritantId =
  | "fragrance"
  | "essential_oils"
  | "drying_alcohol"
  | "physical_scrub"
  | "witch_hazel";

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  photoDataUrl?: string;
  actives: ActiveId[];
  irritants: IrritantId[];
  preferredTime: "am" | "pm" | "both";
  strengthNote?: string;
  amount?: string;
  howToApply?: string;
  waitMinutes?: number;
  stepOrder?: number;
  rawIngredients?: string;
  notes?: string;
  createdAt: string;
}

export interface DaySchedule {
  am: string[];
  pm: string[];
  note?: string;
}

export type WeeklySchedule = Record<DayOfWeek, DaySchedule>;

export type SkinStatus =
  | "great"
  | "dry"
  | "peeling"
  | "redness"
  | "stinging"
  | "breakout";

export interface DailyLog {
  date: string; // YYYY-MM-DD
  amCompleted: string[];
  pmCompleted: string[];
  skinStatus?: SkinStatus;
  notes?: string;
  recoveryOverride?: boolean;
}

export type CompatibilitySeverity = "conflict" | "caution" | "synergy";

export type FixAction =
  | {
      type: "move_to_slot";
      productId: string;
      fromDay: DayOfWeek;
      fromTime: TimeOfDay;
      toDay: DayOfWeek;
      toTime: TimeOfDay;
      label: string;
    }
  | {
      type: "remove_from_slot";
      productId: string;
      day: DayOfWeek;
      time: TimeOfDay;
      label: string;
    }
  | {
      type: "add_to_all_am";
      productId: string;
      label: string;
    }
  | {
      type: "remove_from_all_am";
      productId: string;
      label: string;
    };

export interface CompatibilityIssue {
  id: string;
  severity: CompatibilitySeverity;
  scope: "same_session" | "weekly_load" | "timing" | "guardrail" | "shelf_pair";
  title: string;
  reason: string;
  recommendation: string;
  productIds: string[];
  day?: DayOfWeek;
  time?: TimeOfDay;
  fix?: FixAction;
}

export interface RoutineAnalysis {
  score: number;
  conflicts: CompatibilityIssue[];
  cautions: CompatibilityIssue[];
  synergies: CompatibilityIssue[];
  productStatus: Record<string, "great" | "caution" | "conflict">;
}

export interface AppSettings {
  geminiApiKey?: string;
  geminiModel?: string;
  googleClientId?: string;
  googleCalendarId?: string;
  lastDriveSyncAt?: string;
  lastCalendarSyncAt?: string;
  amRoutineTime?: string; // e.g. "08:00"
  pmRoutineTime?: string; // e.g. "21:30"
  sandwichMethod: boolean;
  activeTemplateId?: string;
  startedRetinoidDate?: string; // YYYY-MM-DD
}

export interface AppData {
  version: number;
  updatedAt: string;
  products: Product[];
  schedule: WeeklySchedule;
  logs: Record<string, DailyLog>;
  settings: AppSettings;
}

export interface RecognizedProductDraft {
  name: string;
  brand: string;
  category: ProductCategory;
  actives: ActiveId[];
  irritants: IrritantId[];
  preferredTime: "am" | "pm" | "both";
  strengthNote?: string;
  amount?: string;
  howToApply?: string;
  waitMinutes?: number;
  rawIngredients?: string;
  confidence?: "high" | "medium" | "low";
  source: "gemini" | "open_beauty_facts" | "ocr" | "manual";
}
