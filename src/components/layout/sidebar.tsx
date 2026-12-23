"use client";

import React from "react";
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  BarChart3,
  Users,
  FolderClosed,
  Settings,
  HelpCircle,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Download,
  Sparkles,
  Smartphone,
  User,
  LogIn,
  Package,
  ShoppingBag,
  Wallet,
  Plug,
} from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { cn } from "@/lib/utils";

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  category: "menu" | "general";
}

export function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    sidebarCollapsed,
    toggleSidebar,
    setIsDownloadAppOpen,
    setIsAuthModalOpen,
    isAuthenticated,
    logout,
    tasks,
  } = useDashboard();

  const { showToast } = useToast();

  const activeTaskCount = tasks.filter((t) => !t.completed).length;

  const navItems: NavItem[] = [
    { id: "Dashboard", label: "Dashboard", icon: LayoutDashboard, category: "menu" },
    { id: "Catalog", label: "Catalog", icon: Package, category: "menu" },
    { id: "Orders", label: "Orders", icon: ShoppingBag, category: "menu" },
    { id: "Finance", label: "Finance", icon: Wallet, category: "menu" },
    { id: "Integrations", label: "Integrations", icon: Plug, category: "menu" },
    { id: "Tasks", label: "Tasks", icon: CheckSquare, badge: `${activeTaskCount > 0 ? activeTaskCount : "12"}+`, category: "menu" },
    { id: "Calendar", label: "Calendar", icon: Calendar, category: "menu" },
    { id: "Projects", label: "Projects", icon: FolderClosed, category: "menu" },
    { id: "Profile", label: "Profile", icon: User, category: "menu" },
    { id: "Analytics", label: "Analytics", icon: BarChart3, category: "menu" },
    { id: "Team", label: "Team", icon: Users, category: "menu" },
    { id: "Settings", label: "Settings", icon: Settings, category: "general" },
    { id: "Help", label: "Help", icon: HelpCircle, category: "general" },
  ];

  const menuItems = navItems.filter((i) => i.category === "menu");
  const generalItems = navItems.filter((i) => i.category === "general");

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId);
    if (tabId !== "Dashboard") {
      showToast(`Navigated to ${tabId}`, `Switched view to ${tabId} workspace.`);
    }
  };

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col justify-between h-screen sticky top-0 bg-white dark:bg-[#111A16] border-r border-black/[0.06] dark:border-white/[0.08] transition-all duration-300 z-30 select-none",
        sidebarCollapsed ? "w-20 px-3 py-6" : "w-64 lg:w-68 px-5 py-6"
      )}
    >
      {/* Top Section: Brand + Navigation */}
      <div className="space-y-5">
        {/* Brand Header: ASTRO */}
        <div className="flex items-center justify-between">
          <div
            onClick={() => setActiveTab("Dashboard")}
            className="flex items-center gap-3 cursor-pointer group"
          >
            {/* ASTRO Space/Orbital Logo Icon */}
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-center text-emerald-800 dark:text-emerald-300 shadow-sm group-hover:scale-105 transition-transform shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-6 h-6 text-[#0F4A38] dark:text-[#34D399]"
              >
                <circle cx="12" cy="12" r="3.5" fill="currentColor" fillOpacity="0.25" />
                <path d="M4.5 12a7.5 7.5 0 0 1 15 0c0 4.14-3.36 7.5-7.5 7.5a7.5 7.5 0 0 1-7.5-7.5Z" />
                <path d="M12 2v3m0 14v3M2 12h3m14 0h3" strokeDasharray="1.5 1.5" />
              </svg>
            </div>

            {!sidebarCollapsed && (
              <div className="flex flex-col">
                <span className="font-extrabold text-xl tracking-tight text-neutral-900 dark:text-neutral-100 font-sans">
                  ASTRO
                </span>
                <span className="text-[10px] uppercase tracking-widest text-emerald-700 dark:text-emerald-400 font-bold -mt-0.5">
                  Workspace
                </span>
              </div>
            )}
          </div>

          {/* Sidebar Collapse Button */}
          <button
            onClick={toggleSidebar}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Sections */}
        <div className="space-y-5 pt-1 overflow-y-auto max-h-[calc(100vh-280px)]">
          {/* MENU Category */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3 text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1.5">
                Menu
              </p>
            )}

            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={cn(
                    "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-150 relative group",
                    isActive
                      ? "bg-emerald-50 dark:bg-[#1A2C23] text-emerald-950 dark:text-emerald-100 font-semibold shadow-xs"
                      : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-[#16211C]"
                  )}
                >
                  {/* Left active capsule indicator */}
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 bg-[#0F4A38] dark:bg-emerald-400 rounded-r-full" />
                  )}

                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0 transition-colors",
                      isActive
                        ? "text-[#0F4A38] dark:text-emerald-400"
                        : "text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-300"
                    )}
                  />

                  {!sidebarCollapsed && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}

                  {!sidebarCollapsed && item.badge && (
                    <span className="px-2 py-0.5 text-[11px] font-bold bg-[#0F4A38] text-white dark:bg-emerald-500 dark:text-neutral-950 rounded-full shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* GENERAL Category */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3 text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1.5">
                General
              </p>
            )}

            {generalItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={cn(
                    "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-150 relative group",
                    isActive
                      ? "bg-emerald-50 dark:bg-[#1A2C23] text-emerald-950 dark:text-emerald-100 font-semibold"
                      : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-[#16211C]"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0 transition-colors",
                      isActive
                        ? "text-[#0F4A38] dark:text-emerald-400"
                        : "text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-300"
                    )}
                  />

                  {!sidebarCollapsed && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                </button>
              );
            })}

            {/* Login / Logout action button */}
            {isAuthenticated ? (
              <button
                onClick={() => {
                  logout();
                  showToast("Signed Out", "You have logged out of ASTRO.");
                }}
                title={sidebarCollapsed ? "Logout" : undefined}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium text-neutral-500 dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all duration-150"
              >
                <LogOut className="w-5 h-5 shrink-0 text-neutral-400" />
                {!sidebarCollapsed && <span className="flex-1 text-left">Logout</span>}
              </button>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                title={sidebarCollapsed ? "Sign In" : undefined}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-all duration-150"
              >
                <LogIn className="w-5 h-5 shrink-0" />
                {!sidebarCollapsed && <span className="flex-1 text-left font-semibold">Sign In / Register</span>}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Promo Card: "Download ASTRO Mobile" */}
      {!sidebarCollapsed ? (
        <div className="mt-4 rounded-3xl p-4 relative overflow-hidden bg-[#0A261E] text-white shadow-orbit-card border border-emerald-900/40">
          <div className="absolute -right-6 -top-6 w-28 h-28 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300 shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">ASTRO App</span>
          </div>

          <h4 className="text-sm font-bold text-white leading-tight">
            Download our Mobile App
          </h4>
          <p className="text-xs text-emerald-100/70 mt-1 mb-3">
            Get easy access in another way
          </p>

          <button
            onClick={() => setIsDownloadAppOpen(true)}
            className="w-full py-2 px-3 rounded-full bg-[#145743] hover:bg-[#1A6B53] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
      ) : (
        <button
          onClick={() => setIsDownloadAppOpen(true)}
          className="w-10 h-10 mx-auto rounded-2xl bg-[#0A261E] text-emerald-300 flex items-center justify-center hover:bg-[#145743] transition-colors shadow-sm"
          title="Download Mobile App"
        >
          <Smartphone className="w-5 h-5" />
        </button>
      )}
    </aside>
  );
}
