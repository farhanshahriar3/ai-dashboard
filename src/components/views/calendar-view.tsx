"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Clock, Video, MapPin } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Button } from "@/components/ui/button";
import { WorkspaceGate } from "@/components/ui/workspace-state";
import { EventFormModal } from "@/components/modals/event-form-modal";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadEvents } from "@/lib/workspace";
import { formatClock, localDate } from "@/lib/utils";
import type { CalendarEvent } from "@/types/dashboard";

const TYPE_COLOR: Record<CalendarEvent["type"], string> = {
  meeting: "bg-[#0F4A38] dark:bg-emerald-700",
  deadline: "bg-rose-600",
  review: "bg-blue-600",
  milestone: "bg-purple-600",
  general: "bg-neutral-600",
};

/** True when the event touches this day, in the viewer's time zone. */
function isOnDay(event: CalendarEvent, day: string): boolean {
  return localDate(new Date(event.startsAt)) <= day && localDate(new Date(event.endsAt)) >= day;
}

export function CalendarView() {
  const { activeCompany, workspaceStatus, projects, locations, canCreateWork, canManageWork } = useDashboard();
  const companyId = activeCompany?.company.id;

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<CalendarEvent | "new" | null>(null);
  const latestRequest = useRef(0);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Days calculations
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const today = localDate();
  const isCurrentMonth = today.startsWith(localDate(new Date(year, month, 1)).slice(0, 7));

  // The workspace is a dependency because it changes after every save.
  const reloadEvents = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    if (!companyId || workspaceStatus !== "ready") return;
    setIsLoading(true);
    try {
      const firstCell = new Date(year, month, 1 - new Date(year, month, 1).getDay());
      const afterLastCell = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate() + 42);
      const data = await loadEvents(getSupabaseBrowserClient(), companyId, firstCell, afterLastCell, {
        projects,
        locations,
      });
      if (request !== latestRequest.current) return;
      setEvents(data);
      setLoadError(null);
    } catch (error) {
      if (request !== latestRequest.current) return;
      setEvents([]);
      setLoadError(error instanceof Error ? error.message : "Could not load events.");
    }
    setIsLoading(false);
  }, [companyId, workspaceStatus, year, month, projects, locations]);

  useEffect(() => {
    void reloadEvents();
  }, [reloadEvents]);

  const showMonth = (offset: number) => {
    setCurrentDate(new Date(year, month + offset, 1));
    setSelectedDay(1);
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDay(now.getDate());
  };

  // 42 cells: six full weeks, including days of the months around this one.
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(year, month, index - firstDayIndex + 1);
    const dateString = localDate(date);
    const inMonth = index >= firstDayIndex && index < firstDayIndex + daysInMonth;
    return {
      dayNumber: date.getDate(),
      isCurrentMonth: inMonth,
      isToday: dateString === today,
      isSelected: inMonth && date.getDate() === selectedDay,
      dateString,
      events: events.filter((ev) => isOnDay(ev, dateString)),
    };
  });

  const selectedDate = localDate(new Date(year, month, selectedDay));
  const dayEvents = events.filter((ev) => isOnDay(ev, selectedDate));

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
              Calendar
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Meetings, deadlines, reviews and milestones, shown in your own time zone.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleToday}>
            Today
          </Button>
          {canCreateWork && workspaceStatus === "ready" && (
            <Button variant="primary" size="sm" onClick={() => setEditing("new")}>
              <Plus className="w-4 h-4 mr-1.5" />
              New Event
            </Button>
          )}
        </div>
      </div>

      <WorkspaceGate>
      {loadError && (
        <p role="alert" className="mb-4 text-xs font-medium text-rose-600 dark:text-rose-400">
          {loadError}{" "}
          <button className="underline" onClick={() => void reloadEvents()}>
            Try again
          </button>
        </p>
      )}
      {/* Main Grid: Calendar on Left (8 cols) & Day Schedule on Right (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Calendar Body */}
        <div className="lg:col-span-8 p-5 sm:p-7 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card space-y-5">
          {/* Month Navigator Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
                {monthNames[month]} {year}
              </h2>
              {isCurrentMonth && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                  Current Month
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-[#192620] p-1 rounded-full border border-neutral-200/60 dark:border-neutral-800">
              <button
                onClick={() => showMonth(-1)}
                className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#121D17] text-neutral-600 dark:text-neutral-300 transition-colors"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => showMonth(1)}
                className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#121D17] text-neutral-600 dark:text-neutral-300 transition-colors"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 text-center font-bold text-xs uppercase tracking-wider text-neutral-400 dark:text-neutral-500 pb-2 border-b border-black/[0.04] dark:border-white/[0.06]">
            {daysOfWeek.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* 42-cell Month Grid */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {days.map((item) => {
              return (
                <button
                  type="button"
                  key={item.dateString}
                  disabled={!item.isCurrentMonth}
                  aria-pressed={item.isSelected}
                  onClick={() => setSelectedDay(item.dayNumber)}
                  className={`min-h-[70px] sm:min-h-[85px] min-w-0 p-2 rounded-2xl border transition-all flex flex-col justify-between text-left ${
                    !item.isCurrentMonth
                      ? "opacity-30 border-transparent bg-neutral-50/50 dark:bg-neutral-900/20"
                      : item.isSelected
                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20"
                      : "bg-white dark:bg-[#15221C] border-black/[0.04] dark:border-white/[0.06] hover:border-emerald-300 dark:hover:border-emerald-700"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      item.isToday
                        ? "bg-[#0F4A38] text-white dark:bg-emerald-500 dark:text-neutral-950 shadow-xs"
                        : item.isSelected
                        ? "text-emerald-950 dark:text-emerald-300"
                        : "text-neutral-700 dark:text-neutral-300"
                    }`}
                  >
                    {item.dayNumber}
                  </span>

                  {/* Event indicator dots / chips */}
                  {item.events.length > 0 && (
                    <span className="block w-full space-y-1 mt-1">
                      {item.events.slice(0, 2).map((ev) => (
                        <span
                          key={ev.id}
                          className={`block px-1.5 py-0.5 rounded-md text-[10px] font-bold truncate text-white leading-tight ${TYPE_COLOR[ev.type]}`}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {item.events.length > 2 && (
                        <span className="block text-[10px] text-neutral-400">+{item.events.length - 2} more</span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Sidebar: Selected Day Agenda */}
        <div className="lg:col-span-4 p-5 sm:p-7 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.04] dark:border-white/[0.06]">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
                  {monthNames[month]} {selectedDay}, {year}
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {isLoading ? "Loading…" : `${dayEvents.length} scheduled item${dayEvents.length === 1 ? "" : "s"}`}
                </p>
              </div>

              {canCreateWork && (
                <button
                  onClick={() => setEditing("new")}
                  className="p-2 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                  aria-label="Schedule on this day"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* List of day events */}
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {dayEvents.length === 0 ? (
                <div className="p-8 text-center text-neutral-400 text-xs border border-dashed rounded-2xl">
                  No events on this day.
                </div>
              ) : (
                dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#182620] border border-neutral-200/60 dark:border-neutral-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{ev.title}</h4>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md text-white ${TYPE_COLOR[ev.type]}`}
                      >
                        {ev.type}
                      </span>
                    </div>
                    {ev.description && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-pre-wrap">{ev.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-neutral-400" />
                        {formatClock(ev.startsAt)} to {formatClock(ev.endsAt)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-neutral-400" />
                        {ev.scopeName}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {ev.meetingUrl && (
                        <a
                          href={ev.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 hover:underline"
                        >
                          <Video className="w-3.5 h-3.5" />
                          Join meeting
                        </a>
                      )}
                      {canManageWork(ev) && (
                        <button onClick={() => setEditing(ev)} className="hover:underline">
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      </WorkspaceGate>

      {editing && (
        <EventFormModal
          existing={editing === "new" ? null : editing}
          day={selectedDate}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
