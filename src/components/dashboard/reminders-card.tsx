"use client";

import React from "react";
import { Clock, Video } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Button } from "@/components/ui/button";
import { formatClock, formatDate, localDate } from "@/lib/utils";

export function RemindersCard() {
  const { upcomingEvents, setActiveTab } = useDashboard();
  const [next, ...later] = upcomingEvents;
  const when = (timestamp: string) => {
    const day = localDate(new Date(timestamp));
    return `${day === localDate() ? "Today" : formatDate(day)}, ${formatClock(timestamp)}`;
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between select-none">
      <div>
        <span className="block mb-3 text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
          Upcoming
        </span>
        {next ? (
          <>
            <h3 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight leading-snug">
              {next.title}
            </h3>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{when(next.startsAt)}</span>
            </div>
            <ul className="mt-4 space-y-2">
              {later.slice(0, 3).map((event) => (
                <li key={event.id} className="text-xs">
                  <span className="block font-semibold text-neutral-800 dark:text-neutral-200 truncate">{event.title}</span>
                  <span className="text-neutral-400">{when(event.startsAt)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-neutral-400">Nothing is scheduled.</p>
        )}
      </div>

      <div className="mt-5">
        {next?.meetingUrl ? (
          <a
            href={next.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 text-sm font-semibold rounded-full shadow-sm flex items-center justify-center gap-2 bg-[#0F4A38] hover:bg-[#135E47] text-white dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors"
          >
            <Video className="w-4 h-4" />
            Join Meeting
          </a>
        ) : (
          <Button variant="secondary" onClick={() => setActiveTab("Calendar")} className="w-full">
            Open Calendar
          </Button>
        )}
      </div>
    </div>
  );
}
