"use client";

import React from "react";
import { BarChart3, TrendingUp, Users, Target, Clock, Zap } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
} from "recharts";
import { useDashboard } from "@/context/dashboard-context";
import { formatHoursMins } from "@/lib/utils";

export function AnalyticsView() {
  const { analyticsData, timerState, overallProgress, completedProjectsCount, projects } = useDashboard();

  const areaData = [
    { name: "Mon", velocity: 45, sprintScore: 68 },
    { name: "Tue", velocity: 58, sprintScore: 74 },
    { name: "Wed", velocity: 82, sprintScore: 88 },
    { name: "Thu", velocity: 65, sprintScore: 79 },
    { name: "Fri", velocity: 90, sprintScore: 92 },
    { name: "Sat", velocity: 35, sprintScore: 60 },
    { name: "Sun", velocity: 40, sprintScore: 65 },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
          Workspace Intelligence & Velocity
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Deep telemetry across team throughput, sprint velocity, and time allocation.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span>Overall Completion</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">{overallProgress}%</p>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">+8.4% vs last cycle</span>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span>Hours Tracked Today</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">
            {formatHoursMins(timerState.todayTrackedSeconds)}
          </p>
          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">92% of target pace</span>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span>Delivered Projects</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">{completedProjectsCount}</p>
          <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">On schedule</span>
        </div>
      </div>

      <div className="p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
        <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 mb-4">
          Weekly Sprint Velocity
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={areaData}>
              <defs>
                <linearGradient id="colorVelocity" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="name" tick={{ fill: "#9CA3AF", fontSize: 12 }} axisLine={false} />
              <YAxis tick={{ fill: "#9CA3AF", fontSize: 12 }} axisLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="velocity" stroke="#10B981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorVelocity)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
