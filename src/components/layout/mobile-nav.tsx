"use client";

import React, { useEffect } from "react";
import {
  X,
  LayoutDashboard,
  CheckSquare,
  Calendar,
  BarChart3,
  Users,
  FolderClosed,
  Settings,
  HelpCircle,
  LogOut,
  Plus,
  Smartphone,
  User,
  LogIn,
  Package,
  ShoppingBag,
  Wallet,
  Plug,
} from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const {
    mobileNavOpen,
    setMobileNavOpen,
    activeTab,
    setActiveTab,
    setProjectForm,
    setTaskForm,
    canManageProjects,
    canCreateWork,
    setIsDownloadAppOpen,
    setIsAuthModalOpen,
    isAuthenticated,
    logout,
    tasks,
  } = useDashboard();

  const activeTaskCount = tasks.filter((t) => !t.completed).length;

  useEffect(() => {
    if (mobileNavOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [mobileNavOpen]);

  if (!mobileNavOpen) return null;

  const navItems = [
    { id: "Dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "Catalog", label: "Catalog", icon: Package },
    { id: "Orders", label: "Orders", icon: ShoppingBag },
    { id: "Finance", label: "Finance", icon: Wallet },
    { id: "Integrations", label: "Integrations", icon: Plug },
    { id: "Tasks", label: "Tasks", icon: CheckSquare, badge: activeTaskCount > 0 ? String(activeTaskCount) : undefined },
    { id: "Calendar", label: "Calendar", icon: Calendar },
    { id: "Projects", label: "Projects", icon: FolderClosed },
    { id: "Profile", label: "Profile", icon: User },
    { id: "Analytics", label: "Analytics", icon: BarChart3 },
    { id: "Team", label: "Team", icon: Users },
    { id: "Settings", label: "Settings", icon: Settings },
    { id: "Help", label: "Help", icon: HelpCircle },
  ];

  return (
    <div className="fixed inset-0 z-50 md:hidden animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => setMobileNavOpen(false)}
      />

      {/* Drawer */}
      <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white dark:bg-[#111A16] p-6 shadow-2xl flex flex-col justify-between overflow-y-auto animate-scale-in border-r border-black/[0.08] dark:border-white/[0.08]">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-800 dark:text-emerald-300">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  className="w-5 h-5 text-[#0F4A38] dark:text-[#34D399]"
                >
                  <circle cx="12" cy="12" r="3.5" fill="currentColor" fillOpacity="0.25" />
                  <path d="M4.5 12a7.5 7.5 0 0 1 15 0c0 4.14-3.36 7.5-7.5 7.5a7.5 7.5 0 0 1-7.5-7.5Z" />
                </svg>
              </div>
              <span className="font-extrabold text-xl tracking-tight text-neutral-900 dark:text-neutral-100">
                ASTRO
              </span>
            </div>

            <button
              onClick={() => setMobileNavOpen(false)}
              className="p-2 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Action buttons */}
          <div className="grid grid-cols-2 gap-2">
            {canManageProjects && (
              <button
                onClick={() => {
                  setMobileNavOpen(false);
                  setProjectForm({});
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-[#0F4A38] text-white text-xs font-semibold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Project
              </button>
            )}
            {canCreateWork && (
              <button
                onClick={() => {
                  setMobileNavOpen(false);
                  setTaskForm({});
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-semibold"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                Task
              </button>
            )}
          </div>

          {/* Nav items */}
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-medium transition-all",
                    isActive
                      ? "bg-emerald-50 dark:bg-[#1A2C23] text-emerald-950 dark:text-emerald-100 font-semibold"
                      : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/40"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={cn("w-5 h-5", isActive ? "text-[#0F4A38] dark:text-emerald-400" : "")} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="px-2 py-0.5 text-xs font-bold bg-[#0F4A38] text-white dark:bg-emerald-500 dark:text-neutral-950 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Download promo & Auth */}
        <div className="mt-6 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
          <button
            onClick={() => {
              setMobileNavOpen(false);
              setIsDownloadAppOpen(true);
            }}
            className="w-full flex items-center justify-between p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-left"
          >
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <div>
                <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">ASTRO Mobile App</p>
                <p className="text-[11px] text-neutral-500">Tap to download</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Get</span>
          </button>

          {isAuthenticated ? (
            <button
              onClick={() => {
                logout();
                setMobileNavOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          ) : (
            <button
              onClick={() => {
                setMobileNavOpen(false);
                setIsAuthModalOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 font-semibold"
            >
              <LogIn className="w-4 h-4" />
              Sign In / Register
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
