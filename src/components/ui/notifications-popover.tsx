"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bell, Check, MessageSquare, CheckSquare, FolderGit2, Users, Shield } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function NotificationsPopover() {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const popoverRef = useRef<HTMLDivElement>(null);
  const { notifications, unreadNotificationsCount, markNotificationAsRead, markAllNotificationsAsRead } =
    useDashboard();
  const { showToast } = useToast();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "unread") return !n.read;
    return true;
  });

  const getIcon = (type: string) => {
    switch (type) {
      case "comment":
        return <MessageSquare className="w-3.5 h-3.5 text-blue-500" />;
      case "task":
        return <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />;
      case "project":
        return <FolderGit2 className="w-3.5 h-3.5 text-amber-500" />;
      case "team":
        return <Users className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <Shield className="w-3.5 h-3.5 text-rose-500" />;
    }
  };

  return (
    <div className="relative" ref={popoverRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-full bg-white dark:bg-[#15201B] border border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-sm"
        aria-label="View notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadNotificationsCount > 0 && (
          <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white dark:ring-[#15201B] animate-pulse" />
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-80 md:w-96 bg-white dark:bg-[#14201A] rounded-3xl border border-black/[0.08] dark:border-white/[0.1] shadow-orbit-elevated z-50 overflow-hidden animate-scale-in">
          <div className="p-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100">Notifications</h3>
              {unreadNotificationsCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded-full">
                  {unreadNotificationsCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  markAllNotificationsAsRead();
                  showToast("Marked as read", "All notifications have been cleared.");
                }}
                className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline px-2 py-1 rounded-lg"
              >
                Mark all read
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 px-4 py-2 border-b border-black/[0.04] dark:border-white/[0.06] bg-neutral-50/50 dark:bg-neutral-900/30">
            <button
              onClick={() => setFilter("all")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                filter === "all"
                  ? "bg-white dark:bg-[#1D2B24] text-neutral-900 dark:text-neutral-100 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter("unread")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                filter === "unread"
                  ? "bg-white dark:bg-[#1D2B24] text-neutral-900 dark:text-neutral-100 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              Unread ({unreadNotificationsCount})
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/40">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-400">
                No {filter === "unread" ? "unread" : ""} notifications.
              </div>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markNotificationAsRead(n.id)}
                  className={`p-3.5 flex items-start gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 cursor-pointer transition-colors ${
                    !n.read ? "bg-emerald-50/40 dark:bg-emerald-950/20" : ""
                  }`}
                >
                  <div className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 shrink-0 mt-0.5">
                    {getIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <p
                        className={`text-xs font-semibold truncate ${
                          !n.read
                            ? "text-neutral-900 dark:text-neutral-100"
                            : "text-neutral-600 dark:text-neutral-400"
                        }`}
                      >
                        {n.title}
                      </p>
                      <span className="text-[10px] text-neutral-400 shrink-0">{n.timeAgo}</span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug line-clamp-2">
                      {n.description}
                    </p>
                  </div>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
