"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ChevronDown,
  User,
  Settings,
  HelpCircle,
  LogOut,
  Sun,
  Moon,
  Laptop,
  LogIn,
  Edit3,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useTheme } from "@/context/theme-context";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function ProfileDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { theme, setTheme } = useTheme();
  const { currentUser, setActiveTab, setIsAuthModalOpen, logout, isAuthenticated } = useDashboard();
  const { showToast } = useToast();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2.5 p-1.5 pr-3 rounded-full hover:bg-neutral-100 dark:hover:bg-[#18241F] transition-all border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700"
        aria-label="User account menu"
      >
        <Avatar
          initials={currentUser.initials}
          name={currentUser.name}
          avatarBg={currentUser.avatarBg}
          size="sm"
          status={currentUser.status}
        />
        <div className="hidden lg:flex flex-col text-left">
          <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 leading-tight">
            {currentUser.name}
          </span>
          <span className="text-[11px] text-neutral-400 leading-tight truncate max-w-[120px]">
            {currentUser.email}
          </span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-neutral-400 hidden lg:block" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-64 bg-white dark:bg-[#14201A] rounded-3xl border border-black/[0.08] dark:border-white/[0.1] shadow-orbit-elevated z-50 p-2 animate-scale-in">
          <div className="p-3 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center gap-3">
            <Avatar
              initials={currentUser.initials}
              name={currentUser.name}
              avatarBg={currentUser.avatarBg}
              size="md"
              status={currentUser.status}
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                {currentUser.name}
              </p>
              <p className="text-xs text-neutral-400 truncate">{currentUser.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded-full">
                {currentUser.role}
              </span>
            </div>
          </div>

          {/* Theme selector section */}
          <div className="p-2 border-b border-black/[0.06] dark:border-white/[0.08]">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Appearance
            </p>
            <div className="grid grid-cols-3 gap-1 mt-1 p-1 bg-neutral-100 dark:bg-[#0D1612] rounded-2xl">
              <button
                onClick={() => setTheme("light")}
                className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-xl transition-all ${
                  theme === "light"
                    ? "bg-white text-emerald-800 shadow-sm font-semibold"
                    : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-xl transition-all ${
                  theme === "dark"
                    ? "bg-[#1B2923] text-emerald-400 shadow-sm font-semibold"
                    : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
              <button
                onClick={() => setTheme("system")}
                className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-xl transition-all ${
                  theme === "system"
                    ? "bg-white dark:bg-[#1B2923] text-emerald-600 dark:text-emerald-400 shadow-sm font-semibold"
                    : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                Auto
              </button>
            </div>
          </div>

          <div className="p-1 space-y-0.5">
            <button
              onClick={() => {
                setActiveTab("Profile");
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-xl transition-colors"
            >
              <Edit3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Edit My Profile
            </button>
            <button
              onClick={() => {
                setActiveTab("Calendar");
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#1D2B24] rounded-xl transition-colors"
            >
              <User className="w-4 h-4 text-neutral-400" />
              Calendar & Schedule
            </button>
            <button
              onClick={() => {
                setIsAuthModalOpen(true);
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#1D2B24] rounded-xl transition-colors"
            >
              <LogIn className="w-4 h-4 text-neutral-400" />
              Switch Account / Login
            </button>
            <button
              onClick={() => {
                setActiveTab("Settings");
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#1D2B24] rounded-xl transition-colors"
            >
              <Settings className="w-4 h-4 text-neutral-400" />
              Workspace Settings
            </button>
          </div>

          <div className="p-1 border-t border-black/[0.06] dark:border-white/[0.08]">
            <button
              onClick={() => {
                logout();
                setIsOpen(false);
                showToast("Logged out", "You have been safely signed out of ASTRO.");
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
