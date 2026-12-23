import React from "react";

/** Centered card used by the pages people see before they are signed in. */
export function AuthPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#15201B] rounded-3xl border border-black/[0.08] dark:border-white/[0.1] shadow-orbit-elevated p-6 md:p-7">
        <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">{title}</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 mb-5">{description}</p>
        {children}
      </div>
    </main>
  );
}
