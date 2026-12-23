"use client";

import React, { useState, useRef, useEffect } from "react";
import { Building2, ChevronDown, Plus, Check } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";

export function CompanySwitcher() {
  const {
    isAuthenticated,
    companies,
    activeCompany,
    setActiveCompanyId,
    setIsOnboardingOpen,
    setIsAuthModalOpen,
  } = useDashboard();

  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!isAuthenticated) {
    return (
      <button
        onClick={() => setIsAuthModalOpen(true)}
        className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
      >
        Sign In
      </button>
    );
  }

  if (!activeCompany) {
    return (
      <button
        onClick={() => setIsOnboardingOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
        Create Business
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white dark:bg-[#15201B] border border-neutral-200/80 dark:border-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:border-emerald-500/50 shadow-sm transition-all"
        aria-label="Switch active business"
      >
        <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span className="max-w-[84px] sm:max-w-[130px] truncate">{activeCompany.company.name}</span>
        <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#14201A] rounded-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-orbit-elevated z-50 p-1.5 animate-scale-in">
          <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Your Businesses
          </p>
          <div className="space-y-0.5 max-h-56 overflow-y-auto">
            {companies.map((c) => {
              const isSelected = c.company.id === activeCompany.company.id;
              return (
                <button
                  key={c.company.id}
                  onClick={() => {
                    setActiveCompanyId(c.company.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                    isSelected
                      ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#1C2A24]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{c.company.name}</p>
                    <p className="text-[10px] text-neutral-400 capitalize">
                      {c.membership.role} • {c.membership.access_scope.replace("_", " ")}
                    </p>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
          </div>
          <div className="border-t border-black/[0.06] dark:border-white/[0.08] mt-1.5 pt-1.5">
            <button
              onClick={() => {
                setIsOpen(false);
                setIsOnboardingOpen(true);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New Business
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
