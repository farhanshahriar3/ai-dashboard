import React from "react";
import { cn } from "@/lib/utils";
import { UserStatus } from "@/types/dashboard";

interface AvatarProps {
  initials?: string;
  name?: string;
  avatarBg?: string;
  status?: UserStatus;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

export function Avatar({
  initials,
  name,
  avatarBg = "bg-emerald-100 text-emerald-800",
  status,
  size = "md",
  className,
}: AvatarProps) {
  const displayInitials =
    initials ||
    (name
      ? name
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2)
      : "U");

  const sizeClasses = {
    xs: "w-6 h-6 text-[10px]",
    sm: "w-8 h-8 text-xs",
    md: "w-9 h-9 text-xs font-semibold",
    lg: "w-11 h-11 text-sm font-semibold",
    xl: "w-14 h-14 text-base font-bold",
  };

  const statusDotSize = {
    xs: "w-1.5 h-1.5 ring-1",
    sm: "w-2 h-2 ring-1.5",
    md: "w-2.5 h-2.5 ring-2",
    lg: "w-3 h-3 ring-2",
    xl: "w-3.5 h-3.5 ring-2",
  };

  const statusColors = {
    online: "bg-emerald-500",
    busy: "bg-amber-500",
    away: "bg-orange-400",
    offline: "bg-neutral-400",
  };

  return (
    <div className={cn("relative inline-flex shrink-0 select-none", className)}>
      <div
        className={cn(
          "rounded-full flex items-center justify-center font-medium shadow-sm transition-transform hover:scale-105",
          sizeClasses[size],
          avatarBg
        )}
      >
        {displayInitials}
      </div>
      {status && (
        <span
          className={cn(
            "absolute bottom-0 right-0 rounded-full ring-white dark:ring-[#121A16]",
            statusDotSize[size],
            statusColors[status]
          )}
          title={`Status: ${status}`}
        />
      )}
    </div>
  );
}
