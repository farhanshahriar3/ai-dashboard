"use client";

import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  Video,
  Users,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Button } from "@/components/ui/button";
import { useToast } from "@/context/toast-context";
import { Avatar } from "@/components/ui/avatar";

export function CalendarView() {
  const { calendarEvents, addCalendarEvent, projects, reminders } = useDashboard();
  const { showToast } = useToast();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate());
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);

  // New Event form state
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("02:00 PM - 03:00 PM");
  const [eventType, setEventType] = useState<"meeting" | "deadline" | "review" | "milestone">("meeting");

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
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const currentDayNumber = today.getDate();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDay(now.getDate());
  };

  // Calendar cells
  const days = [];

  // Previous month trailing days
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    days.push({
      dayNumber: daysInPrevMonth - i,
      isCurrentMonth: false,
      dateString: `${year}-${String(month).padStart(2, "0")}-${String(daysInPrevMonth - i).padStart(2, "0")}`,
    });
  }

  // Current month days
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({
      dayNumber: i,
      isCurrentMonth: true,
      isToday: isCurrentMonth && i === currentDayNumber,
      isSelected: i === selectedDay,
      dateString: `${year}-${String(month + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`,
    });
  }

  // Next month leading days to complete grid (42 cells)
  const remainingCells = 42 - days.length;
  for (let i = 1; i <= remainingCells; i++) {
    days.push({
      dayNumber: i,
      isCurrentMonth: false,
      dateString: `${year}-${String(month + 2).padStart(2, "0")}-${String(i).padStart(2, "0")}`,
    });
  }

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;

    const formattedDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`;

    addCalendarEvent({
      title: eventTitle.trim(),
      date: formattedDate,
      startTime: eventTime.split("-")[0]?.trim() || "02:00 PM",
      endTime: eventTime.split("-")[1]?.trim() || "03:00 PM",
      type: eventType,
      color: eventType === "meeting" ? "bg-emerald-600" : eventType === "deadline" ? "bg-rose-500" : "bg-blue-500",
    });

    showToast("Event Scheduled", `"${eventTitle}" scheduled for ${monthNames[month]} ${selectedDay}, ${year}.`);
    setEventTitle("");
    setIsAddEventOpen(false);
  };

  // Events for selected day
  const selectedDateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`;
  const dayEvents = calendarEvents.filter((ev) => ev.date === selectedDateStr);

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
              Real-Time Calendar
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              Live {year}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Manage sprint milestones, sprint reviews, and client presentations on real time schedule.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleToday}>
            Today
          </Button>
          <Button variant="primary" size="sm" onClick={() => setIsAddEventOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Event
          </Button>
        </div>
      </div>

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
                onClick={handlePrevMonth}
                className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#121D17] text-neutral-600 dark:text-neutral-300 transition-colors"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNextMonth}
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
            {days.map((item, index) => {
              const hasEvents = calendarEvents.some((ev) => ev.date === item.dateString);

              return (
                <div
                  key={index}
                  onClick={() => {
                    if (item.isCurrentMonth) setSelectedDay(item.dayNumber);
                  }}
                  className={`min-h-[70px] sm:min-h-[85px] p-2 rounded-2xl border transition-all flex flex-col justify-between cursor-pointer ${
                    !item.isCurrentMonth
                      ? "opacity-30 border-transparent bg-neutral-50/50 dark:bg-neutral-900/20"
                      : item.isSelected
                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20"
                      : "bg-white dark:bg-[#15221C] border-black/[0.04] dark:border-white/[0.06] hover:border-emerald-300 dark:hover:border-emerald-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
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

                    {item.isToday && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping hidden sm:block" />
                    )}
                  </div>

                  {/* Event indicator dots / chips */}
                  {hasEvents && (
                    <div className="space-y-1 mt-1">
                      {calendarEvents
                        .filter((ev) => ev.date === item.dateString)
                        .slice(0, 2)
                        .map((ev) => (
                          <div
                            key={ev.id}
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-bold truncate text-white bg-[#0F4A38] dark:bg-emerald-700 leading-tight"
                          >
                            {ev.title}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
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
                  {dayEvents.length} scheduled item{dayEvents.length === 1 ? "" : "s"}
                </p>
              </div>

              <button
                onClick={() => setIsAddEventOpen(true)}
                className="p-2 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                title="Schedule on this day"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* List of day events */}
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {dayEvents.length === 0 ? (
                <div className="p-8 text-center text-neutral-400 text-xs border border-dashed rounded-2xl">
                  No events scheduled for this day. Click &ldquo;+&rdquo; or &ldquo;New Event&rdquo; to add one.
                </div>
              ) : (
                dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#182620] border border-neutral-200/60 dark:border-neutral-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{ev.title}</h4>
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        {ev.type}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-neutral-400" />
                        {ev.startTime} - {ev.endTime}
                      </span>
                    </div>

                    {ev.attendees && (
                      <div className="flex -space-x-1.5 pt-1">
                        {ev.attendees.map((att) => (
                          <Avatar key={att.id} initials={att.initials} avatarBg={att.avatarBg} size="xs" />
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Start Video Reminder */}
          <div className="p-4 rounded-2xl bg-[#08291F] text-white space-y-2 border border-emerald-900/50">
            <div className="flex items-center gap-2">
              <Video className="w-4 h-4 text-emerald-300" />
              <span className="text-xs font-bold text-emerald-300">ASTRO Video Rooms</span>
            </div>
            <p className="text-xs text-emerald-100/70">
              Host instant workspace syncs with real-time screen sharing and AI note taking.
            </p>
            <button
              onClick={() => showToast("Starting Video Call", "Connecting to secure ASTRO room...")}
              className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors"
            >
              Start Instant Meeting
            </button>
          </div>
        </div>
      </div>

      {/* Add Event Modal Form */}
      {isAddEventOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-[#15201B] rounded-3xl p-6 shadow-2xl border border-black/[0.08] dark:border-white/[0.1] space-y-4 animate-scale-in">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-50">
              Schedule Event for {monthNames[month]} {selectedDay}, {year}
            </h3>

            <form onSubmit={handleAddEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-neutral-500 mb-1.5">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="e.g. Q4 Executive Strategy Sync"
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-500 mb-1.5">
                    Time Window
                  </label>
                  <input
                    type="text"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    placeholder="02:00 PM - 03:00 PM"
                    className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-500 mb-1.5">
                    Event Type
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="meeting">Meeting</option>
                    <option value="deadline">Deadline</option>
                    <option value="review">Review</option>
                    <option value="milestone">Milestone</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                <Button type="button" variant="ghost" onClick={() => setIsAddEventOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Event
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
