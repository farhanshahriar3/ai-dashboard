"use client";

import React, { useState } from "react";
import { useDashboard } from "@/context/dashboard-context";
import { cn, formatDate, localDate } from "@/lib/utils";
import type { Task } from "@/types/dashboard";

// 7 daily bars, 6 five-day bars, or 9 ten-day bars.
const PERIODS = { "7D": { bars: 7, days: 1 }, "30D": { bars: 6, days: 5 }, "90D": { bars: 9, days: 10 } };
type Period = keyof typeof PERIODS;

function buildBars(tasks: Task[], period: Period) {
  const { bars, days } = PERIODS[period];
  return Array.from({ length: bars }, (_, index) => {
    const to = localDate(new Date(), -(bars - 1 - index) * days);
    const from = localDate(new Date(), -(bars - 1 - index) * days - (days - 1));
    const within = (timestamp: string | null) => {
      if (!timestamp) return false;
      const day = localDate(new Date(timestamp));
      return day >= from && day <= to;
    };
    const end = new Date(`${to}T00:00:00`);
    return {
      key: to,
      label: end.toLocaleDateString(undefined, days === 1 ? { weekday: "short" } : { month: "short", day: "numeric" }),
      range: days === 1 ? formatDate(to) : `${formatDate(from)} to ${formatDate(to)}`,
      completed: tasks.filter((t) => within(t.completedAt)).length,
      created: tasks.filter((t) => within(t.createdAt)).length,
    };
  });
}

export function ProjectAnalytics() {
  const { tasks } = useDashboard();
  const [period, setPeriod] = useState<Period>("7D");
  const bars = buildBars(tasks, period);
  const highest = Math.max(1, ...bars.flatMap((bar) => [bar.completed, bar.created]));
  const isEmpty = bars.every((bar) => bar.completed + bar.created === 0);

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between select-none">
      <div className="flex items-center justify-between gap-2 mb-6">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Task Activity
          </h3>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">Tasks created and completed</p>
        </div>

        <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-[#192620] p-1 rounded-full border border-neutral-200/60 dark:border-neutral-800">
          {(Object.keys(PERIODS) as Period[]).map((key) => (
            <button
              key={key}
              onClick={() => setPeriod(key)}
              aria-pressed={period === key}
              className={cn(
                "px-2.5 py-1 rounded-full text-xs font-semibold transition-all",
                period === key
                  ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-xs"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
              )}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {isEmpty ? (
        <p className="h-48 sm:h-52 flex items-center justify-center text-sm text-neutral-400">
          No task activity in this period.
        </p>
      ) : (
        <div className="h-48 sm:h-52 flex items-stretch gap-1.5 sm:gap-3 px-1 sm:px-3">
          {bars.map((bar) => (
            <div
              key={bar.key}
              tabIndex={0}
              aria-label={`${bar.range}: ${bar.created} created, ${bar.completed} completed`}
              className="flex-1 min-w-0 flex flex-col relative group focus:outline-none"
            >
              <div className="flex-1 flex items-end justify-center gap-0.5 border-b border-neutral-200 dark:border-neutral-700">
                <Pillar count={bar.created} highest={highest} className="bg-diagonal-stripes border border-b-0 border-neutral-400 dark:border-neutral-500" />
                <Pillar count={bar.completed} highest={highest} className="bg-emerald-600" />
              </div>
              <span className="mt-2 text-center text-[10px] sm:text-xs font-semibold text-neutral-400 truncate">
                {bar.label}
              </span>
              <div className="hidden group-hover:block group-focus:block absolute bottom-10 left-1/2 -translate-x-1/2 px-2.5 py-1.5 rounded-lg bg-neutral-900 text-white text-[10px] whitespace-nowrap shadow-md z-20 pointer-events-none">
                <p className="font-semibold">{bar.range}</p>
                <p>{bar.created} created</p>
                <p>{bar.completed} completed</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-5 pt-4 mt-2 border-t border-black/[0.04] dark:border-white/[0.05] text-xs text-neutral-600 dark:text-neutral-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-diagonal-stripes border border-neutral-400" />
          Created
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
          Completed
        </span>
      </div>
    </div>
  );
}

function Pillar({ count, highest, className }: { count: number; highest: number; className: string }) {
  if (count === 0) return <span className="flex-1 max-w-[20px]" />;
  return <span className={cn("flex-1 max-w-[20px] rounded-t", className)} style={{ height: `${(count / highest) * 100}%` }} />;
}
