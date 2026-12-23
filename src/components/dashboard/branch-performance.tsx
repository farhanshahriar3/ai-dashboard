"use client";

import React from "react";
import { useDashboard } from "@/context/dashboard-context";
import { formatMoney } from "@/lib/utils";

/** Sales by location, for businesses that have any. */
export function BranchPerformance() {
  const { summary, activeCompany } = useDashboard();
  const locations = summary?.locations || [];
  if (locations.length === 0 || !summary?.orders?.ever) return null;
  const highest = Math.max(...locations.map((l) => Number(l.value)));
  const currency = activeCompany?.company.default_currency || "USD";

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
      <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
        Sales by Location
      </h3>
      <p className="text-xs text-neutral-400 mt-0.5 mb-4">Last 30 days, without cancelled orders</p>
      <ul className="space-y-3">
        {locations.slice(0, 6).map((location) => (
          <li key={location.id}>
            <div className="flex justify-between gap-3 text-xs mb-1">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">{location.name}</span>
              <span className="text-neutral-500 dark:text-neutral-400 shrink-0">
                {formatMoney(Number(location.value), currency)} · {location.orders} order{location.orders === 1 ? "" : "s"}
              </span>
            </div>
            <div className="h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${highest > 0 ? (Number(location.value) / highest) * 100 : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {locations.length > 6 && <p className="text-[11px] text-neutral-400 mt-3">And {locations.length - 6} more locations.</p>}
    </div>
  );
}
