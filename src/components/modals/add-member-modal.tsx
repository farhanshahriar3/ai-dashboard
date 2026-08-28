"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function AddMemberModal() {
  const { isAddMemberOpen, setIsAddMemberOpen, addTeamMember } = useDashboard();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [role, setRole] = useState("Frontend Engineer");
  const [email, setEmail] = useState("");
  const [activity, setActivity] = useState("Joined workspace");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    setIsSubmitting(true);

    setTimeout(() => {
      const colors = [
        "bg-emerald-100 text-emerald-800 border-emerald-300",
        "bg-amber-100 text-amber-800 border-amber-300",
        "bg-blue-100 text-blue-800 border-blue-300",
        "bg-purple-100 text-purple-800 border-purple-300",
        "bg-rose-100 text-rose-800 border-rose-300",
      ];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];

      addTeamMember({
        name: name.trim(),
        role: role.trim(),
        email: email.trim(),
        avatarBg: randomColor,
        currentActivity: activity.trim() || "Onboarding & setup",
      });

      showToast("Invitation Sent", `${name} has been invited to collaborate.`);
      setIsSubmitting(false);
      setIsAddMemberOpen(false);
      setName("");
      setEmail("");
    }, 300);
  };

  return (
    <ModalWrapper
      isOpen={isAddMemberOpen}
      onClose={() => setIsAddMemberOpen(false)}
      title="Invite Team Member"
      description="Invite colleagues to collaborate on ASTRO projects with custom access roles."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Maya Lin"
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Work Email *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. maya.l@company.io"
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Role / Responsibility
          </label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="Product Designer">Product Designer</option>
            <option value="Lead Frontend Engineer">Lead Frontend Engineer</option>
            <option value="Senior Backend Architect">Senior Backend Architect</option>
            <option value="Full Stack Engineer">Full Stack Engineer</option>
            <option value="QA Lead">QA Lead</option>
            <option value="Product Manager">Product Manager</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Initial Task / Activity
          </label>
          <input
            type="text"
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="e.g. Working on Mobile App Wireframes"
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={() => setIsAddMemberOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            Send Invitation
          </Button>
        </div>
      </form>
    </ModalWrapper>
  );
}
