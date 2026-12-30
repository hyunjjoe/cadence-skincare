import {
  AppSettings,
  DAYS_OF_WEEK,
  DayOfWeek,
  Product,
  TimeOfDay,
  WeeklySchedule,
} from "@/types/skincare";
import {
  getNightFocusLabel,
  sortProductsInRoutineOrder,
} from "@/lib/compatibility";
import { isRetinoid } from "@/lib/ingredients";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const CALENDAR_SUMMARY = "Skincare Routine (Cadence)";

const ICAL_BYDAY: Record<DayOfWeek, string> = {
  mon: "MO",
  tue: "TU",
  wed: "WE",
  thu: "TH",
  fri: "FR",
  sat: "SA",
  sun: "SU",
};

const JS_DAY_INDEX: Record<DayOfWeek, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

let gisLoadPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required"));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Google Sign-In script."));
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export async function requestGoogleCalendarToken(
  clientId: string
): Promise<string> {
  if (!clientId.trim()) {
    throw new Error(
      "Please enter your Google Cloud OAuth Client ID first (or use the instant .ics download below with zero setup)."
    );
  }
  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error("Google Sign-In failed to initialize.");
  }

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: CALENDAR_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description ||
                resp.error ||
                "Google Calendar authorization was cancelled."
            )
          );
          return;
        }
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: "" });
  });
}

function parseTimeParts(timeStr: string | undefined, fallbackH: number, fallbackM: number) {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return { hour: fallbackH, minute: fallbackM };
  }
  const [h, m] = timeStr.split(":").map(Number);
  return { hour: h, minute: m };
}

function getNextOccurrenceDate(day: DayOfWeek, hour: number, minute: number): Date {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0,
    0
  );
  const diff = (JS_DAY_INDEX[day] - now.getDay() + 7) % 7;
  target.setDate(target.getDate() + diff);
  return target;
}

function buildEventContent(
  day: DayOfWeek,
  time: TimeOfDay,
  products: Product[],
  schedule: WeeklySchedule,
  sandwichMethod: boolean
): { title: string; description: string } | null {
  const byId = new Map(products.map((p) => [p.id, p]));
  const slotProducts = sortProductsInRoutineOrder(
    (schedule[day]?.[time] ?? [])
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p))
  );

  if (slotProducts.length === 0) return null;

  const isPm = time === "pm";
  const focus = isPm ? getNightFocusLabel(slotProducts) : null;
  const hasRetinoid = isPm && slotProducts.some((p) => isRetinoid(p.actives));

  const title = isPm
    ? `PM Skincare • ${focus?.label ?? "Evening Routine"}`
    : `AM Skincare Routine (${slotProducts.length} steps)`;

  const lines: string[] = [];
  if (hasRetinoid && sandwichMethod) {
    lines.push(
      "Sandwich Method: Apply a thin layer of moisturizer before retinoid, wait 15 min until dry, apply pea-sized retinoid, then seal with moisturizer."
    );
    lines.push("");
  }

  slotProducts.forEach((p, idx) => {
    const metaParts = [
      p.amount ? `Amount: ${p.amount}` : null,
      p.waitMinutes ? `Wait ${p.waitMinutes}m (dry skin)` : null,
    ].filter(Boolean);
    lines.push(
      `${idx + 1}. ${p.brand ? `${p.brand} ` : ""}${p.name}${
        metaParts.length ? ` — ${metaParts.join(" | ")}` : ""
      }`
    );
    if (p.howToApply) {
      lines.push(`   How: ${p.howToApply}`);
    }
  });

  lines.push("");
  lines.push("Synced from Cadence Skincare Tracker");

  return { title, description: lines.join("\n") };
}

function formatLocalIsoForGCal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:00`;
}

function formatIcsLocalDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(
    d.getHours()
  )}${pad(d.getMinutes())}00`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Generates a standalone `.ics` calendar file representing a dedicated
 * "Skincare Routine (Cadence)" calendar with recurring weekly AM & PM routines.
 */
export function generateRoutineIcs(
  products: Product[],
  schedule: WeeklySchedule,
  settings: Pick<AppSettings, "amRoutineTime" | "pmRoutineTime" | "sandwichMethod">
): string {
  const tz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Los_Angeles"
      : "America/Los_Angeles";

  const amParts = parseTimeParts(settings.amRoutineTime, 8, 0);
  const pmParts = parseTimeParts(settings.pmRoutineTime, 21, 30);
  const dtStamp =
    new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cadence//Skincare Routine Tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${CALENDAR_SUMMARY}`,
    `X-WR-TIMEZONE:${tz}`,
  ];

  for (const { id: day } of DAYS_OF_WEEK) {
    for (const time of ["am", "pm"] as TimeOfDay[]) {
      const content = buildEventContent(
        day,
        time,
        products,
        schedule,
        settings.sandwichMethod
      );
      if (!content) continue;

      const { hour, minute } = time === "am" ? amParts : pmParts;
      const start = getNextOccurrenceDate(day, hour, minute);
      const end = new Date(start.getTime() + 15 * 60 * 1000);

      lines.push("BEGIN:VEVENT");
      lines.push(`UID:cadence-${day}-${time}@skincare.local`);
      lines.push(`DTSTAMP:${dtStamp}`);
      lines.push(`DTSTART;TZID=${tz}:${formatIcsLocalDateTime(start)}`);
      lines.push(`DTEND;TZID=${tz}:${formatIcsLocalDateTime(end)}`);
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${ICAL_BYDAY[day]}`);
      lines.push(`SUMMARY:${escapeIcsText(content.title)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(content.description)}`);
      lines.push("END:VEVENT");
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

async function gcalFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google Calendar error (${res.status}): ${text.slice(0, 180)}`);
  }
  return res;
}

/**
 * Syncs your weekly AM/PM skincare routine into a dedicated secondary calendar
 * ("Skincare Routine (Cadence)") on your Google Calendar account.
 */
export async function syncRoutineToGoogleCalendar(
  accessToken: string,
  products: Product[],
  schedule: WeeklySchedule,
  settings: AppSettings
): Promise<{ calendarId: string; eventCount: number; syncedAt: string }> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Los_Angeles";
  let calendarId = settings.googleCalendarId;

  // Verify existing secondary calendar or create a brand-new separate calendar
  if (calendarId) {
    try {
      await gcalFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}`,
        accessToken
      );
    } catch {
      calendarId = undefined;
    }
  }

  if (!calendarId) {
    const createRes = await gcalFetch(
      "https://www.googleapis.com/calendar/v3/calendars",
      accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: CALENDAR_SUMMARY,
          description:
            "Dedicated AM/PM skincare routine & tretinoin schedule synced from Cadence.",
          timeZone: tz,
        }),
      }
    );
    const created = await createRes.json();
    calendarId = created.id as string;
  }

  // Clear previously synced Cadence events inside this separate calendar
  const listRes = await gcalFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events?privateExtendedProperty=source%3Dcadence`,
    accessToken
  );
  const listJson = await listRes.json();
  const existingEvents = (listJson.items ?? []) as { id: string }[];
  for (const ev of existingEvents) {
    await gcalFetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events/${encodeURIComponent(ev.id)}`,
      accessToken,
      { method: "DELETE" }
    ).catch(() => {});
  }

  const amParts = parseTimeParts(settings.amRoutineTime, 8, 0);
  const pmParts = parseTimeParts(settings.pmRoutineTime, 21, 30);
  let eventCount = 0;

  for (const { id: day } of DAYS_OF_WEEK) {
    for (const time of ["am", "pm"] as TimeOfDay[]) {
      const content = buildEventContent(
        day,
        time,
        products,
        schedule,
        settings.sandwichMethod
      );
      if (!content) continue;

      const { hour, minute } = time === "am" ? amParts : pmParts;
      const start = getNextOccurrenceDate(day, hour, minute);
      const end = new Date(start.getTime() + 15 * 60 * 1000);

      await gcalFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}/events`,
        accessToken,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            summary: content.title,
            description: content.description,
            colorId: time === "pm" ? "9" : "2",
            start: {
              dateTime: formatLocalIsoForGCal(start),
              timeZone: tz,
            },
            end: {
              dateTime: formatLocalIsoForGCal(end),
              timeZone: tz,
            },
            recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${ICAL_BYDAY[day]}`],
            extendedProperties: {
              private: { source: "cadence", day, time },
            },
          }),
        }
      );
      eventCount += 1;
    }
  }

  return {
    calendarId,
    eventCount,
    syncedAt: new Date().toISOString(),
  };
}
