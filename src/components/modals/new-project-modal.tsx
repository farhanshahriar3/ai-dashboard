"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { PriorityLevel, ProjectStatus } from "@/types/dashboard";
import { getRealDateOffset } from "@/lib/utils";

export function NewProjectModal() {
  const { isNewProjectOpen, setIsNewProjectOpen, addProject, team } = useDashboard();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Web Application");
  const [priority, setPriority] = useState<PriorityLevel>("High");
  const [status, setStatus] = useState<ProjectStatus>("Planning");
  const [dueDate, setDueDate] = useState(() => getRealDateOffset(14));
  const [budget, setBudget] = useState("$15,000");
  const [description, setDescription] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<string[]>([team[0]?.id || ""]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleMember = (memberId: string) => {
    setSelectedTeam((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);

    setTimeout(() => {
      addProject({
        name: name.trim(),
        category,
        status,
        dueDate,
        budget,
        priority,
        description,
        iconBg: "bg-emerald-500",
        iconType: "sparkles",
        teamMembers: selectedTeam,
      });

      showToast("Project Created Successfully", `"${name}" has been added to your workspace.`);
      setIsSubmitting(false);
      setIsNewProjectOpen(false);

      // Reset form
      setName("");
      setDescription("");
    }, 400);
  };

  return (
    <ModalWrapper
      isOpen={isNewProjectOpen}
      onClose={() => setIsNewProjectOpen(false)}
      title="Create New Project"
      description="Define the scope, assign team members, and set milestone deadlines."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Project Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Next-Gen Design System v3"
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="Web Application">Web Application</option>
              <option value="Backend Architecture">Backend Architecture</option>
              <option value="Mobile App">Mobile App</option>
              <option fresh-ui="" value="Design System">
                Design System
              </option>
              <option value="Performance & SEO">Performance & SEO</option>
              <option value="Quality Assurance">Quality Assurance</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
              Target Due Date
            </label>
            <input
              type="text"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder="e.g. Next month, 2 weeks"
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
              Allocated Budget
            </label>
            <input
              type="text"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="e.g. $20,000"
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
            Assign Team Members
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {team.map((member) => {
              const isSelected = selectedTeam.includes(member.id);
              return (
                <button
                  type="button"
                  key={member.id}
                  onClick={() => toggleMember(member.id)}
                  className={`flex items-center gap-2 p-2 rounded-2xl border text-left text-xs transition-all ${
                    isSelected
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200"
                      : "bg-neutral-50 dark:bg-[#192620] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-200 dark:bg-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                    {member.initials}
                  </span>
                  <span className="truncate font-medium">{member.name.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
            Brief Overview
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Key deliverables, milestones, and architectural goals..."
            className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#1C2C24] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={() => setIsNewProjectOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            Create Project
          </Button>
        </div>
      </form>
    </ModalWrapper>
  );
}
