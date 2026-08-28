import React from "react";
import { cn } from "@/lib/utils";
import { ProjectStatus, PriorityLevel } from "@/types/dashboard";

interface BadgeProps {
  children?: React.ReactNode;
  status?: ProjectStatus | "Pending" | "Done" | "Todo";
  priority?: PriorityLevel;
  variant?: "default" | "outline" | "subtle" | "emerald";
  className?: string;
  size?: "sm" | "md";
}

export function Badge({ children, status, priority, variant = "subtle", className, size = "sm" }: BadgeProps) {
  let badgeStyles = "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";

  if (status) {
    switch (status) {
      case "Completed":
      case "Done":
        badgeStyles = "bg-[#E6F7ED] text-[#0E7A4A] border border-[#C2EBD4] dark:bg-[#0D3B2A] dark:text-[#34D399] dark:border-[#165A3F]";
        break;
      case "In Progress":
        badgeStyles = "bg-[#FEF6E8] text-[#B45309] border border-[#FDE6B8] dark:bg-[#3D2808] dark:text-[#FBBF24] dark:border-[#6B460B]";
        break;
      case "In Review":
        badgeStyles = "bg-[#EEF2FF] text-[#4F46E5] border border-[#D5DEFF] dark:bg-[#1E1B4B] dark:text-[#818CF8] dark:border-[#312E81]";
        break;
      case "Planning":
      case "Pending":
      case "Todo":
        badgeStyles = "bg-[#FFF1F2] text-[#E11D48] border border-[#FFE4E6] dark:bg-[#3F0E17] dark:text-[#FB7185] dark:border-[#671626]";
        break;
      case "Overdue":
        badgeStyles = "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] dark:bg-[#450A0A] dark:text-[#F87171] dark:border-[#7F1D1D]";
        break;
    }
  } else if (priority) {
    switch (priority) {
      case "Urgent":
        badgeStyles = "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900";
        break;
      case "High":
        badgeStyles = "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-200 dark:border-orange-900";
        break;
      case "Medium":
        badgeStyles = "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900";
        break;
      case "Low":
        badgeStyles = "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900";
        break;
    }
  }

  const sizeStyles = size === "sm" ? "px-2.5 py-0.5 text-xs font-medium" : "px-3 py-1 text-xs font-semibold";

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-colors whitespace-nowrap",
        badgeStyles,
        sizeStyles,
        className
      )}
    >
      {children || status || priority}
    </span>
  );
}
