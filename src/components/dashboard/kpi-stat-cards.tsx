"use client";

import React from "react";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { cn } from "@/lib/utils";

export function KPIStatCards() {
  const { kpis, setActiveTab } = useDashboard();
  const { showToast } = useToast();

  const handleCardClick = (label: string) => {
    if (label.includes("Project")) {
      setActiveTab("Projects");
      showToast(`Filter: ${label}`, "Filtered workspace projects view.");
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {kpis.map((kpi) => {
        const isPrimary = kpi.isPrimary;

        return (
          <div
            key={kpi.id}
            onClick={() => handleCardClick(kpi.label)}
            className={cn(
              "p-5 rounded-3xl transition-all duration-200 cursor-pointer relative overflow-hidden group select-none",
              isPrimary
                ? "bg-[#0F4A38] text-white shadow-orbit-hover dark:bg-[#0E3D2F] dark:border dark:border-emerald-700/40"
                : "bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card hover:shadow-orbit-hover hover:border-emerald-500/30"
            )}
          >
            {/* Top row: Label + Top-right arrow button */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <span
                className={cn(
                  "text-xs font-bold tracking-tight",
                  isPrimary
                    ? "text-emerald-100/90"
                    : "text-neutral-600 dark:text-neutral-400"
                )}
              >
                {kpi.label}
              </span>

              <div
                className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
                  isPrimary
                    ? "bg-white/15 text-white"
                    : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                )}
              >
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>

            {/* Middle: Big Stat Number */}
            <div className="my-2">
              <span
                className={cn(
                  "text-3xl sm:text-4xl font-extrabold tracking-tight font-sans",
                  isPrimary
                    ? "text-white"
                    : "text-neutral-900 dark:text-neutral-50"
                )}
              >
                {kpi.value}
              </span>
            </div>

            {/* Bottom: Trend Pill / Status indicator matching reference */}
            <div className="flex items-center gap-2 mt-3 pt-1">
              {kpi.id !== "kpi-4" ? (
                <div className="flex items-center gap-1.5 text-xs">
                  <span
                    className={cn(
                      "inline-flex items-center justify-center px-1.5 py-0.5 rounded-md text-[11px] font-bold",
                      isPrimary
                        ? "bg-white/20 text-emerald-100"
                        : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                    )}
                  >
                    {kpi.change}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] truncate",
                      isPrimary
                        ? "text-emerald-100/75"
                        : "text-neutral-400 dark:text-neutral-500"
                    )}
                  >
                    {kpi.changeText}
                  </span>
                </div>
              ) : (
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  {kpi.change}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
