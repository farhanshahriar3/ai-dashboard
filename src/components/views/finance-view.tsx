"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Wallet, Plus, RefreshCw, TrendingUp, TrendingDown } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type { ExpenseRow, OrderRow } from "@/types/database";

export function FinanceView() {
  const { activeCompany, isAuthenticated, setIsAuthModalOpen, hasModulePermission } = useDashboard();
  const { showToast } = useToast();

  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [category, setCategory] = useState("Marketing / Ads");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const canWriteFinance =
    hasModulePermission("finance", "write") ||
    activeCompany?.membership.role === "accountant";

  const loadFinance = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const [{ data: expData }, { data: ordData }] = await Promise.all([
        supabase
          .from("expenses")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("incurred_on", { ascending: false })
          .limit(50),
        supabase
          .from("orders")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .neq("status", "cancelled"),
      ]);
      setExpenses((expData || []) as ExpenseRow[]);
      setOrders((ordData || []) as OrderRow[]);
    } finally {
      setLoading(false);
    }
  }, [activeCompany]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany || !amount) return;
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("expenses").insert({
        company_id: activeCompany.company.id,
        category,
        description: description.trim() || null,
        amount: Number(amount) || 0,
        currency: activeCompany.company.default_currency || "USD",
      });
      if (error) {
        showToast("Expense error", error.message);
      } else {
        showToast("Expense Logged", `${category} recorded.`);
        setDescription("");
        setAmount("");
        await loadFinance();
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated || !activeCompany) {
    return (
      <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center space-y-3">
        <Wallet className="w-10 h-10 text-emerald-600 mx-auto" />
        <h2 className="text-lg font-bold">Finance & Profitability</h2>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">
          Sign in and select a business to track ad spend, operating expenses, and net profit.
        </p>
        {!isAuthenticated && (
          <Button variant="primary" onClick={() => setIsAuthModalOpen(true)}>
            Sign In
          </Button>
        )}
      </div>
    );
  }

  const totalRevenue = orders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
  const totalExpenses = expenses.reduce((acc, ex) => acc + Number(ex.amount || 0), 0);
  const netMargin = totalRevenue - totalExpenses;
  const currency = activeCompany.company.default_currency || "USD";

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Finance & Expenses</h1>
          <p className="text-sm text-neutral-500">
            Track revenue, ad spend, and operating costs for {activeCompany.company.name}.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void loadFinance()} isLoading={loading}>
          <RefreshCw className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <p className="text-xs text-neutral-400 font-semibold">Gross Order Revenue</p>
          <p className="text-2xl font-bold mt-1 flex items-center gap-2">
            {currency} {totalRevenue.toFixed(2)}
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </p>
        </div>
        <div className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <p className="text-xs text-neutral-400 font-semibold">Total Expenses</p>
          <p className="text-2xl font-bold mt-1 flex items-center gap-2">
            {currency} {totalExpenses.toFixed(2)}
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </p>
        </div>
        <div className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08]">
          <p className="text-xs text-neutral-400 font-semibold">Net Cash Margin</p>
          <p className={`text-2xl font-bold mt-1 ${netMargin >= 0 ? "text-emerald-600" : "text-rose-500"}`}>
            {currency} {netMargin.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {canWriteFinance && (
          <form
            onSubmit={handleAddExpense}
            className="lg:col-span-4 bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              Record Expense
            </h2>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
            >
              <option value="Marketing / Ads">Marketing / Ads</option>
              <option value="Packaging & Supplies">Packaging & Supplies</option>
              <option value="Inventory Purchase">Inventory Purchase</option>
              <option value="Courier & Shipping">Courier & Shipping</option>
              <option value="Rent & Utilities">Rent & Utilities</option>
              <option value="Salaries">Salaries</option>
            </select>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (e.g. FB Boost Campaign)"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
            />
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (${currency})`}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
            />
            <Button type="submit" variant="primary" isLoading={saving} className="w-full">
              Add Expense
            </Button>
          </form>
        )}

        <div className={`${canWriteFinance ? "lg:col-span-8" : "lg:col-span-12"} space-y-2.5`}>
          {expenses.length === 0 ? (
            <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center text-sm text-neutral-500">
              No expenses recorded yet.
            </div>
          ) : (
            expenses.map((ex) => (
              <div
                key={ex.id}
                className="bg-white dark:bg-[#131D18] rounded-3xl p-4 border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-bold">{ex.category}</p>
                  <p className="text-xs text-neutral-400">
                    {ex.description || "No description"} • {ex.incurred_on}
                  </p>
                </div>
                <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                  -{ex.currency} {ex.amount}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
