"use client";

import React, { useState } from "react";
import { BarChart3, TrendingUp, Sparkles, Layers } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { useDashboard } from "@/context/dashboard-context";
import { cn } from "@/lib/utils";

export function ProjectAnalytics() {
  const { activeTimeframe, setActiveTimeframe, analyticsData } = useDashboard();
  const [viewMode, setViewMode] = useState<"pillar" | "chart">("pillar");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Custom tooltip for Recharts view
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-[#15201B] p-3 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-orbit-elevated text-xs space-y-1">
          <p className="font-bold text-neutral-900 dark:text-neutral-100 mb-1">
            Day {label} Activity
          </p>
          <div className="flex items-center justify-between gap-3 text-emerald-600 dark:text-emerald-400">
            <span>Completed:</span>
            <span className="font-semibold">{payload[0]?.value}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-emerald-400">
            <span>In Progress:</span>
            <span className="font-semibold">{payload[1]?.value}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-neutral-400">
            <span>Pending:</span>
            <span className="font-semibold">{payload[2]?.value}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between select-none">
      {/* Header with Title + Controls */}
      <div className="flex items-center justify-between gap-2 mb-6">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Project Analytics
          </h3>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
            Velocity and task throughput
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-[#192620] p-1 rounded-full border border-neutral-200/60 dark:border-neutral-800">
          <button
            onClick={() => setActiveTimeframe("7d")}
            className={cn(
              "px-2.5 py-1 rounded-full text-xs font-semibold transition-all",
              activeTimeframe === "7d"
                ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
            )}
          >
            7D
          </button>
          <button
            onClick={() => setActiveTimeframe("30d")}
            className={cn(
              "px-2.5 py-1 rounded-full text-xs font-semibold transition-all",
              activeTimeframe === "30d"
                ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
            )}
          >
            30D
          </button>
          <button
            onClick={() => setActiveTimeframe("90d")}
            className={cn(
              "px-2.5 py-1 rounded-full text-xs font-semibold transition-all",
              activeTimeframe === "90d"
                ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
            )}
          >
            90D
          </button>
        </div>
      </div>

      {/* Main Chart Body */}
      {viewMode === "pillar" ? (
        <div className="w-full">
          {/* Aesthetic Rounded Pillar Chart matching reference image */}
          <div className="h-48 sm:h-52 flex items-end justify-between gap-2 sm:gap-4 px-2 sm:px-4 pb-2">
            {analyticsData.map((item, idx) => {
              // Tuesday style (mint with percentage bubble)
              const isMint = idx === 2;
              // Monday & Wednesday style (deep solid emerald)
              const isDarkEmerald = idx === 1 || idx === 3;
              // Sunday, Thursday, Friday, Saturday (diagonal stripes)
              const isStriped = !isMint && !isDarkEmerald;

              const heightPercentage = item.heightPercent || 65;
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative group cursor-pointer"
                >
                  {/* Floating Percentage Tag (Tuesday pill as seen in reference: 74%) */}
                  {isMint && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[10px] font-bold text-neutral-700 dark:text-neutral-300 shadow-xs whitespace-nowrap z-10 animate-pulse-subtle">
                      74%
                    </div>
                  )}

                  {/* Hover tooltip */}
                  {isHovered && !isMint && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-neutral-900 text-white text-[10px] font-semibold whitespace-nowrap shadow-md z-20 pointer-events-none">
                      {item.total} tasks
                    </div>
                  )}

                  {/* Pillar Bar */}
                  <div
                    style={{ height: `${heightPercentage}%` }}
                    className={cn(
                      "w-full max-w-[48px] rounded-full transition-all duration-300 transform group-hover:scale-y-[1.03] origin-bottom",
                      isDarkEmerald
                        ? "bg-[#0F4A38] dark:bg-[#125D46] shadow-sm"
                        : isMint
                        ? "bg-[#34D399] dark:bg-[#25A274] shadow-sm"
                        : "bg-diagonal-stripes border border-neutral-300/80 dark:border-neutral-700/80 bg-neutral-50/50 dark:bg-neutral-800/40"
                    )}
                  />

                  {/* Day Label */}
                  <span
                    className={cn(
                      "text-xs font-semibold mt-3 transition-colors",
                      isHovered
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-neutral-400 dark:text-neutral-500"
                    )}
                  >
                    {item.day}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Sub legend */}
          <div className="flex items-center justify-center gap-5 pt-4 mt-2 border-t border-black/[0.04] dark:border-white/[0.05] text-xs">
            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0F4A38] dark:bg-emerald-500" />
              <span>Completed</span>
            </div>
            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-[#34D399]" />
              <span>In Progress</span>
            </div>
            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-diagonal-stripes border border-neutral-400" />
              <span>Pending</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full h-52 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analyticsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "#9CA3AF", fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="completed" fill="#0F4A38" radius={[6, 6, 0, 0]} stackId="a" />
              <Bar dataKey="inProgress" fill="#34D399" radius={[0, 0, 0, 0]} stackId="a" />
              <Bar dataKey="pending" fill="#D1D5DB" radius={[6, 6, 0, 0]} stackId="a" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
