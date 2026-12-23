"use client";

import React from "react";
import { ArrowUpRight } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { buildKpis } from "@/lib/dashboard-kpis";
import { cn } from "@/lib/utils";

export function KPIStatCards() {
  const { activeCompany, summary, projects, tasks, setActiveTab } = useDashboard();
  const kpis = buildKpis(summary, projects, tasks, activeCompany?.company.default_currency || "USD");

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {kpis.map((kpi, index) => {
        const isPrimary = index === 0;

        return (
          <button
            key={kpi.label}
            type="button"
            onClick={() => setActiveTab(kpi.tab)}
            className={cn(
              "text-left p-5 rounded-3xl transition-all duration-200 relative overflow-hidden group select-none",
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
                  "text-2xl sm:text-3xl font-extrabold break-words tracking-tight font-sans",
                  isPrimary
                    ? "text-white"
                    : "text-neutral-900 dark:text-neutral-50"
                )}
              >
                {kpi.value}
              </span>
            </div>

            <p className={cn("text-[11px] mt-3", isPrimary ? "text-emerald-100/75" : "text-neutral-500 dark:text-neutral-400")}>
              {kpi.detail}
            </p>
          </button>
        );
      })}
    </div>
  );
}
