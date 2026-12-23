"use client";

import React, { useState, useEffect, useCallback } from "react";
import { BarChart3, TrendingUp, Target, Clock, Zap, DollarSign, Truck, Globe } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { DONE_TASK_DAYS } from "@/lib/workspace";
import { ProjectAnalytics } from "@/components/dashboard/project-analytics";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { BiChannelMetric, BiProductMetric, BiSummary } from "@/types/database";

export function AnalyticsView() {
  const {
    projects,
    tasks,
    activeCompany,
    isAuthenticated,
  } = useDashboard();

  const [biSummary, setBiSummary] = useState<BiSummary | null>(null);
  const [channelMetrics, setChannelMetrics] = useState<BiChannelMetric[]>([]);
  const [productMetrics, setProductMetrics] = useState<BiProductMetric[]>([]);
  const [daysWindow, setDaysWindow] = useState<number>(30);

  const loadBi = useCallback(async () => {
    if (!isAuthenticated || !activeCompany) return;
    try {
      const supabase = getSupabaseBrowserClient();
      const [{ data: sumData }, { data: chanData }, { data: prodData }] = await Promise.all([
        supabase.rpc("get_company_bi_summary", {
          p_company_id: activeCompany.company.id,
          p_days: daysWindow,
        }),
        supabase.rpc("get_bi_channel_performance", {
          p_company_id: activeCompany.company.id,
          p_days: daysWindow,
        }),
        supabase.rpc("get_bi_product_performance", {
          p_company_id: activeCompany.company.id,
          p_days: daysWindow,
        }),
      ]);
      if (Array.isArray(sumData) && sumData[0]) {
        setBiSummary(sumData[0] as BiSummary);
      }
      setChannelMetrics((chanData || []) as BiChannelMetric[]);
      setProductMetrics((prodData || []) as BiProductMetric[]);
    } catch {
      // Leave null if user lacks analytics permission
    }
  }, [isAuthenticated, activeCompany, daysWindow]);

  useEffect(() => {
    void loadBi();
  }, [loadBi]);

  const doneTasks = tasks.filter((t) => t.completed).length;
  const openTasks = tasks.length - doneTasks;
  const completedProjects = projects.filter((p) => p.storedStatus === "Completed").length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Business Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Unified telemetry across native operations, channels, and external data.
          </p>
        </div>
        {activeCompany && (
          <select
            value={daysWindow}
            onChange={(e) => setDaysWindow(Number(e.target.value))}
            className="px-3.5 py-2 rounded-2xl bg-white dark:bg-[#121D17] border border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold w-fit"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
        )}
      </div>

      {activeCompany && biSummary && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
              <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
                <span>Gross Revenue ({biSummary.total_orders} orders)</span>
                <DollarSign className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-extrabold">
                {activeCompany.company.default_currency} {Number(biSummary.gross_revenue).toFixed(2)}
              </p>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                Gross Profit: {Number(biSummary.gross_profit).toFixed(2)}
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
              <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
                <span>Net Profit</span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-extrabold">
                {activeCompany.company.default_currency} {Number(biSummary.net_profit).toFixed(2)}
              </p>
              <span className="text-xs text-neutral-400 font-medium">
                Expenses: {Number(biSummary.total_expenses).toFixed(2)}
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
              <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
                <span>Delivery Success</span>
                <Truck className="w-4 h-4 text-blue-500" />
              </div>
              <p className="text-2xl font-extrabold">{biSummary.delivery_success_rate}%</p>
              <span className="text-xs text-neutral-400 font-medium">
                Return rate: {biSummary.return_rate}%
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
              <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
                <span>Outstanding COD</span>
                <Globe className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-extrabold">
                {activeCompany.company.default_currency} {Number(biSummary.outstanding_cod).toFixed(2)}
              </p>
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                Pending settlement
              </span>
            </div>
          </div>

          {(channelMetrics.length > 0 || productMetrics.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07]">
                <h3 className="text-sm font-bold mb-3">Revenue by Sales Channel</h3>
                <div className="space-y-2">
                  {channelMetrics.map((ch, idx) => (
                    <div key={ch.channel_id || idx} className="flex items-center justify-between text-xs p-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620]">
                      <span className="font-semibold">{ch.channel_name} ({ch.order_count})</span>
                      <span className="font-bold">{activeCompany.company.default_currency} {Number(ch.revenue).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07]">
                <h3 className="text-sm font-bold mb-3">Top Product Variants</h3>
                <div className="space-y-2">
                  {productMetrics.map((pm, idx) => (
                    <div key={pm.variant_id || idx} className="flex items-center justify-between text-xs p-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620]">
                      <span className="font-semibold">{pm.item_title} ({pm.units_sold} sold)</span>
                      <span className="font-bold">{activeCompany.company.default_currency} {Number(pm.revenue).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span>Open Tasks</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">{openTasks}</p>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">That you can see</span>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span>Completed Tasks</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">
            {doneTasks}
          </p>
          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Last {DONE_TASK_DAYS} days</span>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <div className="flex items-center justify-between text-xs text-neutral-400 mb-2">
            <span>Completed Projects</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-50">{completedProjects}</p>
          <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Of {projects.length} in total</span>
        </div>
      </div>

      <ProjectAnalytics />
    </div>
  );
}
