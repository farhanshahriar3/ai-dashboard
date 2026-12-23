"use client";

import React from "react";
import { Search, Mail, Menu, Command } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { NotificationsPopover } from "@/components/ui/notifications-popover";
import { ProfileDropdown } from "@/components/ui/profile-dropdown";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import { useToast } from "@/context/toast-context";

export function TopHeader() {
  const { setCommandPaletteOpen, setMobileNavOpen } = useDashboard();
  const { showToast } = useToast();

  return (
    <header className="w-full py-4 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 bg-[#F5F7F6]/80 dark:bg-[#0B110E]/80 backdrop-blur-md z-20 transition-colors">
      {/* Left: Mobile Menu Toggle & Search Bar */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="p-2.5 rounded-full bg-white dark:bg-[#15201B] border border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 md:hidden shadow-sm"
          aria-label="Open mobile navigation"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Global Search Pill Bar matching the reference UI */}
        <div
          onClick={() => setCommandPaletteOpen(true)}
          className="flex-1 flex items-center gap-3 px-4 py-2.5 rounded-full bg-white dark:bg-[#15201B] border border-black/[0.06] dark:border-white/[0.08] shadow-sm hover:border-emerald-500/50 dark:hover:border-emerald-500/50 cursor-pointer transition-all duration-150 group"
        >
          <Search className="w-4 h-4 text-neutral-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors shrink-0" />
          <span className="text-xs sm:text-sm text-neutral-400 flex-1 truncate select-none">
            Search tasks, projects, people...
          </span>

          <div className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] font-semibold text-neutral-400 border border-neutral-200/60 dark:border-neutral-700 select-none">
            <span className="text-xs">⌘</span>
            <span>F</span>
          </div>
        </div>
      </div>

      {/* Right: Company switcher, quick actions, messages, notifications, profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        <CompanySwitcher />

        {/* Direct Messages / Mail preview */}
        <button
          onClick={() => showToast("Inbox", "No unread direct messages.")}
          className="relative p-2.5 rounded-full bg-white dark:bg-[#15201B] border border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-sm hidden sm:inline-flex"
          aria-label="Direct messages"
        >
          <Mail className="w-4 h-4" />
        </button>

        {/* Notifications Popover */}
        <NotificationsPopover />

        {/* User Profile Pill Dropdown */}
        <ProfileDropdown />
      </div>
    </header>
  );
}
