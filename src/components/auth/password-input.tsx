import React from "react";
import { Lock } from "lucide-react";

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  action?: React.ReactNode;
}

export function PasswordInput({ id, label, value, onChange, autoComplete, action }: PasswordInputProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
          {label} *
        </label>
        {action}
      </div>
      <div className="relative">
        <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
        <input
          id={id}
          type="password"
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••••••"
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
        />
      </div>
    </div>
  );
}
