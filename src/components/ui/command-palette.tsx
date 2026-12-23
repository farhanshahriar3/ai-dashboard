"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  Moon,
  Sun,
  CheckSquare,
  BarChart3,
  Users,
  FolderGit2,
  ArrowRight,
  Sparkles,
  User,
  Calendar,
  LogIn,
} from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useTheme } from "@/context/theme-context";
import { useToast } from "@/context/toast-context";

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    projects,
    tasks,
    team,
    setProjectForm,
    setTaskForm,
    setOpenProjectId,
    canManageProjects,
    canCreateWork,
    setIsAuthModalOpen,
    setActiveTab,
  } = useDashboard();

  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setSelectedIndex(0);
    }
  }, [commandPaletteOpen]);

  interface CommandItem {
    id: string;
    title: string;
    category: "Actions" | "Projects" | "Tasks" | "People" | "Navigation";
    icon: React.ComponentType<{ className?: string }>;
    action: () => void;
  }

  const staticActions: CommandItem[] = [
    {
      id: "nav-profile",
      title: "Edit My Profile & Account Info",
      category: "Actions",
      icon: User,
      action: () => {
        setActiveTab("Profile");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "nav-calendar",
      title: "Open Calendar",
      category: "Navigation",
      icon: Calendar,
      action: () => {
        setActiveTab("Calendar");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "act-new-proj",
      title: "Create New Project",
      category: "Actions",
      icon: Plus,
      action: () => {
        setCommandPaletteOpen(false);
        setProjectForm({});
      },
    },
    {
      id: "act-new-task",
      title: "Create New Task",
      category: "Actions",
      icon: CheckSquare,
      action: () => {
        setCommandPaletteOpen(false);
        setTaskForm({});
      },
    },
    {
      id: "act-auth",
      title: "Sign In / Switch User Account",
      category: "Actions",
      icon: LogIn,
      action: () => {
        setCommandPaletteOpen(false);
        setIsAuthModalOpen(true);
      },
    },
    {
      id: "act-theme",
      title: `Toggle Theme (${theme === "dark" ? "Light Mode" : "Dark Mode"})`,
      category: "Actions",
      icon: theme === "dark" ? Sun : Moon,
      action: () => {
        toggleTheme();
        setCommandPaletteOpen(false);
        showToast("Theme changed", `Switched to ${theme === "dark" ? "light" : "dark"} mode`);
      },
    },
    {
      id: "nav-dash",
      title: "Go to Dashboard",
      category: "Navigation",
      icon: Sparkles,
      action: () => {
        setActiveTab("Dashboard");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "nav-analytics",
      title: "Go to Project Analytics",
      category: "Navigation",
      icon: BarChart3,
      action: () => {
        setActiveTab("Analytics");
        setCommandPaletteOpen(false);
      },
    },
    {
      id: "nav-team",
      title: "Go to Team Directory",
      category: "Navigation",
      icon: Users,
      action: () => {
        setActiveTab("Team");
        setCommandPaletteOpen(false);
      },
    },
  ].filter(
    (item) =>
      (item.id !== "act-new-proj" || canManageProjects) && (item.id !== "act-new-task" || canCreateWork)
  ) as CommandItem[];

  const projectItems: CommandItem[] = projects.map((p) => ({
    id: `p-${p.id}`,
    title: `Project: ${p.name} (${p.status})`,
    category: "Projects",
    icon: FolderGit2,
    action: () => {
      setCommandPaletteOpen(false);
      setOpenProjectId(p.id);
    },
  }));

  const taskItems: CommandItem[] = tasks.map((t) => ({
    id: `t-${t.id}`,
    title: `Task: ${t.title} (${t.priority})`,
    category: "Tasks",
    icon: CheckSquare,
    action: () => {
      setCommandPaletteOpen(false);
      setTaskForm({ id: t.id });
    },
  }));

  const peopleItems: CommandItem[] = team.map((m) => ({
    id: `m-${m.id}`,
    title: m.title ? `${m.name} (${m.title})` : m.name,
    category: "People",
    icon: Users,
    action: () => {
      setCommandPaletteOpen(false);
      setActiveTab("Team");
    },
  }));

  const allItems: CommandItem[] = [...staticActions, ...projectItems, ...taskItems, ...peopleItems];

  const filteredItems = query.trim()
    ? allItems.filter(
        (item) =>
          item.title.toLowerCase().includes(query.toLowerCase()) ||
          item.category.toLowerCase().includes(query.toLowerCase())
      )
    : staticActions;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    } else if (e.key === "Escape") {
      setCommandPaletteOpen(false);
    }
  };

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 md:pt-24 p-4 bg-black/50 dark:bg-black/80 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#131E18] rounded-3xl border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden animate-scale-in"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
          <Search className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command or search ASTRO (projects, tasks, team, profile)..."
            className="w-full bg-transparent text-sm md:text-base text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-medium text-neutral-400 bg-neutral-100 dark:bg-neutral-800 rounded-md border border-neutral-200 dark:border-neutral-700">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-neutral-100 dark:divide-neutral-800/40">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-neutral-400 text-sm">
              No matching results found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left text-sm transition-all ${
                    isSelected
                      ? "bg-emerald-50 dark:bg-[#1C2C24] text-emerald-950 dark:text-emerald-100"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-xl shrink-0 ${
                        isSelected
                          ? "bg-emerald-600 text-white"
                          : "bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="truncate font-medium">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                      {item.category}
                    </span>
                    <ArrowRight className={`w-3.5 h-3.5 text-neutral-400 ${isSelected ? "opacity-100" : "opacity-0"}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 bg-neutral-50 dark:bg-[#0E1712] border-t border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between text-xs text-neutral-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-200 dark:bg-neutral-800 rounded font-mono text-[10px]">↑</kbd>{" "}
              <kbd className="px-1.5 py-0.5 bg-neutral-200 dark:bg-neutral-800 rounded font-mono text-[10px]">↓</kbd> to
              navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-200 dark:bg-neutral-800 rounded font-mono text-[10px]">↵</kbd> to
              select
            </span>
          </div>
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">ASTRO Commands</span>
        </div>
      </div>
    </div>
  );
}
