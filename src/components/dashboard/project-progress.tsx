"use client";

import React from "react";
import { useDashboard } from "@/context/dashboard-context";

export function ProjectProgress() {
  const { projects } = useDashboard();
  const completed = projects.filter((p) => p.storedStatus === "Completed").length;
  const running = projects.filter((p) => p.storedStatus === "In Progress" || p.storedStatus === "In Review").length;
  const planned = projects.length - completed - running;

  const share = (count: number) => (projects.length === 0 ? 0 : (count / projects.length) * 100);
  const completedPercent = share(completed);
  const runningPercent = share(running);
  const pendingPercent = share(planned);

  // Arc gauge calculation parameters (radius 80, stroke 20, center 100, 95)
  // Total arc angle = 180 degrees (from 180deg to 0deg, semi-circle)
  // Circumference for semi-circle: PI * R = 3.14159 * 75 ~= 235.6
  const radius = 75;
  const arcLength = Math.PI * radius;

  const completedStroke = (completedPercent / 100) * arcLength;
  const runningStroke = (runningPercent / 100) * arcLength;
  const pendingStroke = (pendingPercent / 100) * arcLength;

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between select-none">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Project Progress
        </h3>
        <span className="text-xs text-neutral-400 font-medium">{projects.length} project{projects.length === 1 ? "" : "s"}</span>
      </div>

      {/* Semi-circular gauge container */}
      <div className="relative flex flex-col items-center justify-center my-2">
        <svg viewBox="0 0 200 120" className="w-48 sm:w-56 overflow-visible">
          <defs>
            {/* Pattern for Pending segmented arc */}
            <pattern id="arc-stripes" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#A7F3D0" strokeWidth="2.5" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#064E3B" strokeWidth="2.5" className="dark:stroke-emerald-300" />
            </pattern>
          </defs>

          {/* Background track arc */}
          <path
            d="M 25,100 A 75,75 0 0,1 175,100"
            fill="none"
            stroke="currentColor"
            strokeWidth="22"
            strokeLinecap="round"
            className="text-neutral-100 dark:text-neutral-800"
          />

          {/* Completed Segment (Vibrant Solid Emerald - starting from left 180deg) */}
          <path
            d="M 25,100 A 75,75 0 0,1 175,100"
            fill="none"
            stroke="#10B981"
            strokeWidth="22"
            strokeLinecap={completed > 0 ? "round" : "butt"}
            strokeDasharray={`${completedStroke} ${arcLength}`}
            strokeDashoffset="0"
            className="transition-all duration-700 ease-out"
          />

          {/* In Progress Segment (Deep Luxury Emerald) */}
          <path
            d="M 25,100 A 75,75 0 0,1 175,100"
            fill="none"
            stroke="#0F4A38"
            strokeWidth="22"
            strokeDasharray={`${runningStroke} ${arcLength}`}
            strokeDashoffset={`-${completedStroke}`}
            className="transition-all duration-700 ease-out"
          />

          {/* Pending Segment (Pattern Striped) */}
          <path
            d="M 25,100 A 75,75 0 0,1 175,100"
            fill="none"
            stroke="url(#arc-stripes)"
            strokeWidth="22"
            strokeDasharray={`${pendingStroke} ${arcLength}`}
            strokeDashoffset={`-${completedStroke + runningStroke}`}
            className="transition-all duration-700 ease-out"
          />
        </svg>

        {/* Center Numbers Readout matching the reference screenshot */}
        <div className="absolute top-12 flex flex-col items-center justify-center text-center">
          <span className="text-3xl sm:text-4xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight font-sans">
            {Math.round(completedPercent)}%
          </span>
          <span className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 mt-0.5">
            Completed
          </span>
        </div>
      </div>

      {/* Legend below the gauge matching reference */}
      <div className="flex items-center justify-center gap-4 sm:gap-5 pt-3 border-t border-black/[0.04] dark:border-white/[0.05] text-xs">
        <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] shrink-0" />
          <span className="text-[11px] sm:text-xs">Completed ({completed})</span>
        </div>

        <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0F4A38] dark:bg-[#125D46] shrink-0" />
          <span className="text-[11px] sm:text-xs">Active ({running})</span>
        </div>

        <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
          <span className="w-2.5 h-2.5 rounded-full bg-diagonal-stripes border border-neutral-400 shrink-0" />
          <span className="text-[11px] sm:text-xs">Planned ({planned})</span>
        </div>
      </div>
    </div>
  );
}
