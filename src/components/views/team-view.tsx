"use client";

import React from "react";
import { Plus, Mail, Shield, CheckCircle2 } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/context/toast-context";

export function TeamView() {
  const { team, setIsAddMemberOpen } = useDashboard();
  const { showToast } = useToast();

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Team Directory
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Engineers, designers, and managers collaborating on ASTRO.
          </p>
        </div>

        <Button variant="primary" onClick={() => setIsAddMemberOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          Invite Colleague
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {team.map((member) => (
          <div
            key={member.id}
            className="p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-3 mb-3">
                <Avatar
                  initials={member.initials}
                  name={member.name}
                  avatarBg={member.avatarBg}
                  status={member.status}
                  size="lg"
                />
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{member.name}</h3>
                  <p className="text-xs text-neutral-400">{member.role}</p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#1A2822] text-xs space-y-1">
                <p className="text-neutral-400 text-[11px] font-semibold uppercase">Current Focus</p>
                <p className="text-neutral-800 dark:text-neutral-200 font-medium">{member.currentActivity}</p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-neutral-400">{member.lastActive}</span>
              <button
                onClick={() => showToast("Direct Message", `Opening chat with ${member.name}`)}
                className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                Message
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
