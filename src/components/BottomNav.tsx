"use client";

import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export type AppTab = "today" | "week" | "progress" | "shelf" | "check";

interface BottomNavProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
  conflictCount: number;
  cautionCount: number;
}

export function BottomNav({
  activeTab,
  onSelect,
  conflictCount,
  cautionCount,
}: BottomNavProps) {
  const tabs: {
    id: AppTab;
    label: string;
    icon: typeof CheckCircle2;
    badge?: { count: number; tone: "conflict" | "caution" };
  }[] = [
    { id: "today", label: "Today", icon: CheckCircle2 },
    { id: "week", label: "Week", icon: CalendarDays },
    { id: "progress", label: "Progress", icon: BarChart3 },
    { id: "shelf", label: "Shelf", icon: Sparkles },
    {
      id: "check",
      label: "Check",
      icon: ShieldCheck,
      badge:
        conflictCount > 0
          ? { count: conflictCount, tone: "conflict" }
          : cautionCount > 0
          ? { count: cautionCount, tone: "caution" }
          : undefined,
    },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-stoneBorder bg-white/95 backdrop-blur-md pb-safe"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-1 pt-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 transition-colors ${
                active ? "text-sage-600" : "text-mutedInk hover:text-ink"
              }`}
            >
              <div className="relative">
                <Icon
                  className={`h-5 w-5 ${
                    active ? "stroke-[2.4]" : "stroke-[1.9]"
                  }`}
                />
                {tab.badge && (
                  <span
                    className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                      tab.badge.tone === "conflict"
                        ? "bg-terracotta-600"
                        : "bg-amberWarm-600"
                    }`}
                  >
                    {tab.badge.count}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] ${
                  active ? "font-semibold" : "font-medium"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
