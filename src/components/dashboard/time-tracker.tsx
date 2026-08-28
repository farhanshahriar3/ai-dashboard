"use client";

import React from "react";
import { Play, Pause, Square, Clock, Sparkles } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { formatTime, formatHoursMins } from "@/lib/utils";
import { useToast } from "@/context/toast-context";

export function TimeTracker() {
  const { timerState, toggleTimer, resetTimer, setTimerProject, projects } = useDashboard();
  const { showToast } = useToast();

  const handleToggle = () => {
    toggleTimer();
    showToast(
      timerState.isRunning ? "Timer Paused" : "Timer Resumed",
      `Active on: "${timerState.activeProject}"`
    );
  };

  const handleStop = () => {
    resetTimer();
    showToast("Session Saved", `Logged ${formatHoursMins(timerState.seconds)} to workspace.`);
  };

  // Weekly progress calculation (32h / 40h = 80%)
  const weeklyPercent = Math.min(100, Math.round((timerState.weeklyGoalSeconds / 144000) * 100));

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-[#08291F] text-white shadow-orbit-hover relative overflow-hidden select-none border border-emerald-900/50 flex flex-col justify-between">
      {/* Dynamic 3D Organic Wave Curves SVG matching the reference aesthetic */}
      <div className="absolute inset-0 pointer-events-none opacity-45 overflow-hidden">
        <svg
          viewBox="0 0 400 300"
          className="w-full h-full object-cover"
          preserveAspectRatio="none"
        >
          <path
            d="M -50,180 C 100,100 200,280 450,120"
            fill="none"
            stroke="rgba(52, 211, 153, 0.45)"
            strokeWidth="1.8"
          />
          <path
            d="M -50,200 C 120,120 220,290 450,140"
            fill="none"
            stroke="rgba(52, 211, 153, 0.4)"
            strokeWidth="1.8"
          />
          <path
            d="M -50,220 C 140,140 240,300 450,160"
            fill="none"
            stroke="rgba(52, 211, 153, 0.35)"
            strokeWidth="1.8"
          />
          <path
            d="M -50,240 C 160,160 260,310 450,180"
            fill="none"
            stroke="rgba(52, 211, 153, 0.3)"
            strokeWidth="1.8"
          />
          <path
            d="M -50,260 C 180,180 280,320 450,200"
            fill="none"
            stroke="rgba(52, 211, 153, 0.25)"
            strokeWidth="1.8"
          />
          <path
            d="M -50,280 C 200,200 300,330 450,220"
            fill="none"
            stroke="rgba(52, 211, 153, 0.2)"
            strokeWidth="1.8"
          />
          <path
            d="M -50,300 C 220,220 320,340 450,240"
            fill="none"
            stroke="rgba(52, 211, 153, 0.15)"
            strokeWidth="1.8"
          />
          {/* Circular ripple in corner */}
          <circle cx="350" cy="80" r="120" fill="none" stroke="rgba(16, 185, 129, 0.15)" strokeWidth="1.5" />
          <circle cx="350" cy="80" r="80" fill="none" stroke="rgba(16, 185, 129, 0.2)" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
            Time Tracker
          </span>
          <p className="text-[11px] text-emerald-100/70 mt-0.5 font-medium">
            {timerState.activeProject}
          </p>
        </div>

        {timerState.isRunning && (
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            Active
          </span>
        )}
      </div>

      {/* Center Large Live Stopwatch Digital Display matching reference */}
      <div className="relative z-10 my-4 text-center">
        <div className="text-3xl sm:text-4xl font-extrabold tracking-wider font-mono text-white drop-shadow-md">
          {formatTime(timerState.seconds)}
        </div>
      </div>

      {/* Control Buttons matching the circular pause & stop buttons in the reference */}
      <div className="relative z-10 flex items-center justify-center gap-3">
        {/* Pause / Play Button */}
        <button
          onClick={handleToggle}
          className="w-11 h-11 rounded-full bg-white text-[#08291F] flex items-center justify-center hover:bg-emerald-100 transition-all transform active:scale-95 shadow-md font-bold"
          aria-label={timerState.isRunning ? "Pause timer" : "Start timer"}
        >
          {timerState.isRunning ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Stop / Reset Button */}
        <button
          onClick={handleStop}
          className="w-11 h-11 rounded-full bg-rose-500/90 text-white flex items-center justify-center hover:bg-rose-600 transition-all transform active:scale-95 shadow-md"
          aria-label="Stop and reset timer"
        >
          <Square className="w-4 h-4 fill-current" />
        </button>
      </div>

      {/* Bottom Sub-stats: Today's tracked time & Weekly progress */}
      <div className="relative z-10 pt-4 mt-4 border-t border-white/10 text-xs">
        <div className="flex items-center justify-between text-emerald-100/80 mb-1.5">
          <span>Today: {formatHoursMins(timerState.todayTrackedSeconds)}</span>
          <span className="font-semibold text-emerald-300">Weekly 32h / 40h</span>
        </div>
        <div className="w-full h-1.5 bg-emerald-950 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-mint-400 rounded-full transition-all duration-300"
            style={{ width: `${weeklyPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
