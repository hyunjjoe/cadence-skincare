"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  Smartphone,
  X,
} from "lucide-react";
import { AppData, DAYS_OF_WEEK } from "@/types/skincare";
import {
  getNightFocusLabel,
  sortProductsInRoutineOrder,
} from "@/lib/compatibility";

interface WidgetModalProps {
  data: AppData;
  onClose: () => void;
}

export function WidgetModal({ data, onClose }: WidgetModalProps) {
  const [copied, setCopied] = useState(false);
  const appOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://your-app.vercel.app";

  const scriptableCode = useMemo(() => {
    const byId = new Map(data.products.map((p) => [p.id, p]));
    const weeklyPayload: Record<
      string,
      {
        am: { name: string; amount: string }[];
        pm: { name: string; amount: string }[];
        pmFocus: string;
      }
    > = {};

    for (const { id: day } of DAYS_OF_WEEK) {
      const amProds = sortProductsInRoutineOrder(
        data.schedule[day].am
          .map((id) => byId.get(id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
      );
      const pmProds = sortProductsInRoutineOrder(
        data.schedule[day].pm
          .map((id) => byId.get(id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
      );
      weeklyPayload[day] = {
        am: amProds.map((p) => ({ name: p.name, amount: p.amount || "" })),
        pm: pmProds.map((p) => ({ name: p.name, amount: p.amount || "" })),
        pmFocus: getNightFocusLabel(pmProds).label,
      };
    }

    return `// Cadence Skincare Home Screen Widget (for iPhone Scriptable app)
const APP_URL = ${JSON.stringify(`${appOrigin}/widget`)};
const SCHEDULE = ${JSON.stringify(weeklyPayload, null, 2)};

const dayMap = ["sun","mon","tue","wed","thu","fri","sat"];
const now = new Date();
const today = SCHEDULE[dayMap[now.getDay()]];
const isAM = now.getHours() < 16;
const steps = isAM ? today.am : today.pm;

const w = new ListWidget();
w.url = APP_URL;
w.setPadding(14, 14, 14, 14);
w.backgroundColor = isAM ? new Color("#FAF8F5") : new Color("#252E4A");

const header = w.addText(isAM ? "AM Skincare" : "PM • " + today.pmFocus);
header.font = Font.boldSystemFont(14);
header.textColor = isAM ? new Color("#1E2421") : Color.white();
w.addSpacer(6);

for (let i = 0; i < Math.min(steps.length, 6); i++) {
  const s = steps[i];
  const line = w.addText("○ " + (i + 1) + ". " + s.name + (s.amount ? " (" + s.amount + ")" : ""));
  line.font = Font.systemFont(11);
  line.lineLimit = 1;
  line.textColor = isAM ? new Color("#333B36") : new Color("#E6EBF7");
  w.addSpacer(2);
}

w.addSpacer();
const footer = w.addText("Tap to check off steps →");
footer.font = Font.semiboldSystemFont(10);
footer.textColor = isAM ? new Color("#4D7C6B") : new Color("#B8D4C9");

Script.setWidget(w);
Script.complete();`;
  }, [data.products, data.schedule, appOrigin]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(scriptableCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="iPhone Home Screen Widget"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-alabaster shadow-sheet sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-stoneBorder bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-sage-600" />
            <div>
              <h2 className="text-base font-bold text-ink">
                iPhone Widget & Checklist
              </h2>
              <p className="text-xs text-mutedInk">
                Put today&apos;s AM/PM checklist right on your iPhone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-mutedInk hover:bg-alabaster hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-safe">
          {/* Option 1: Compact Widget View */}
          <section className="space-y-2.5 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <h3 className="text-sm font-bold text-ink">
              1. Quick-Check Widget View (1-Tap)
            </h3>
            <p className="text-xs leading-relaxed text-mutedInk">
              Opens an ultra-compact checklist card showing just today&apos;s
              AM/PM steps, amounts, and checkboxes—great for iPhone Action
              Button, Back Tap, or a Lock Screen Shortcut.
            </p>
            <Link
              href="/widget"
              onClick={onClose}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sage-500 py-2.5 text-xs font-semibold text-white"
            >
              Open Compact Widget View <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Option 2: Real iOS Home Screen Widget via Scriptable */}
          <section className="space-y-2.5 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">
                2. iPhone Home Screen Widget (Free)
              </h3>
              <span className="rounded-full bg-sage-50 px-2 py-0.5 text-[10px] font-semibold text-sage-700 border border-sage-100">
                via Scriptable
              </span>
            </div>
            <ol className="list-decimal space-y-1 pl-4 text-xs text-mutedInk">
              <li>
                Install the free <strong>Scriptable</strong> app from the iPhone
                App Store.
              </li>
              <li>
                Tap <strong>Copy Widget Script</strong> below, open Scriptable,
                tap <strong>+</strong>, and paste it.
              </li>
              <li>
                Long-press your iPhone Home Screen → <strong>+</strong> →{" "}
                <strong>Scriptable (Medium or Large)</strong> → choose this
                script. Tapping the widget opens your live checklist!
              </li>
            </ol>

            <button
              type="button"
              onClick={handleCopy}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-ink py-2.5 text-xs font-semibold text-white"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-sage-100" /> Copied Widget
                  Script!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Copy iOS Widget Script
                </>
              )}
            </button>
          </section>

          {/* Honest iOS Limitation Note */}
          <div className="flex items-start gap-2 rounded-2xl border border-stoneBorder bg-white/80 p-3 text-[11px] leading-relaxed text-mutedInk">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              <strong>iOS note:</strong> Apple only allows native Swift
              WidgetKit apps (compiled in Xcode) to have interactive in-widget
              checkboxes directly on the Home Screen. Using Scriptable +{" "}
              <code>/widget</code> gives you a real Home Screen checklist widget
              today at \$0 with zero Apple Developer fees.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
