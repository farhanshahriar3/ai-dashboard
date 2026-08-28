"use client";

import React, { useState } from "react";
import { Video, Calendar, Clock, ArrowRight, ExternalLink } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { Button } from "@/components/ui/button";

export function RemindersCard() {
  const { reminders } = useDashboard();
  const { showToast } = useToast();
  const [inCall, setInCall] = useState(false);

  const primaryReminder = reminders.find((r) => r.isPrimary) || reminders[0];

  const handleStartMeeting = () => {
    setInCall(true);
    showToast(
      "Connecting to Google Meet...",
      `Joining session: "${primaryReminder.title}"`
    );
    setTimeout(() => {
      setInCall(false);
    }, 5000);
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between select-none">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
            Reminders
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Today
          </span>
        </div>

        <h3 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight leading-snug">
          {primaryReminder.title}
        </h3>

        <div className="flex items-center gap-2 text-xs text-neutral-400 dark:text-neutral-500 mt-1">
          <Clock className="w-3.5 h-3.5" />
          <span>Time : {primaryReminder.time}</span>
        </div>
      </div>

      <div className="mt-5">
        <Button
          variant="primary"
          onClick={handleStartMeeting}
          isLoading={inCall}
          className="w-full py-3 h-auto text-sm font-semibold rounded-full shadow-sm flex items-center justify-center gap-2"
        >
          <Video className="w-4 h-4" />
          {inCall ? "Connecting..." : "Start Meeting"}
        </Button>
      </div>
    </div>
  );
}
