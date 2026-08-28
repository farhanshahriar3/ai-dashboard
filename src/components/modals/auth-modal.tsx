"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { Lock, Mail, User, Sparkles, Github, Chrome, Check } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function AuthModal() {
  const { isAuthModalOpen, setIsAuthModalOpen, authMode, setAuthMode, login, signup } = useDashboard();
  const { showToast } = useToast();

  const [email, setEmail] = useState("tmichael20@mail.com");
  const [password, setPassword] = useState("••••••••••••");
  const [name, setName] = useState("Totok Michael");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsSubmitting(true);

    setTimeout(() => {
      if (authMode === "login") {
        login(email.trim(), password, name);
        showToast("Welcome back!", `Signed in as ${name || email}.`);
      } else {
        signup(name.trim() || "New Member", email.trim(), password);
        showToast("Account Created!", `Welcome to ASTRO, ${name}.`);
      }

      setIsSubmitting(false);
      setIsAuthModalOpen(false);
    }, 400);
  };

  const handleQuickDemo = (demoName: string, demoEmail: string) => {
    setName(demoName);
    setEmail(demoEmail);
    login(demoEmail, "demo-pass", demoName);
    showToast("Switched User", `Active session changed to ${demoName}.`);
    setIsAuthModalOpen(false);
  };

  return (
    <ModalWrapper
      isOpen={isAuthModalOpen}
      onClose={() => setIsAuthModalOpen(false)}
      title={authMode === "login" ? "Sign in to ASTRO" : "Create your ASTRO Account"}
      description="Access your workspace telemetry, projects, and collaborative sprint boards."
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Auth Mode Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-neutral-100 dark:bg-[#1A2621]">
          <button
            type="button"
            onClick={() => setAuthMode("login")}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              authMode === "login"
                ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setAuthMode("signup")}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              authMode === "signup"
                ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Quick Demo Pre-fill Pill Bar */}
        <div className="p-3 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/80 text-xs">
          <span className="font-bold text-emerald-900 dark:text-emerald-300 block mb-1.5">
            Quick Switch Demo Profiles:
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo("Totok Michael", "tmichael20@mail.com")}
              className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#14221C] border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              Totok Michael (Admin)
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo("Alexandra Deff", "alexandra.d@astro.io")}
              className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#14221C] border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              Alexandra Deff (Lead)
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {authMode === "signup" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maya Chen"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
              Work Email *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                Password *
              </label>
              {authMode === "login" && (
                <button
                  type="button"
                  onClick={() => showToast("Password Reset", "Password reset instructions sent to your email.")}
                  className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                >
                  Forgot?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" isLoading={isSubmitting} className="w-full py-3 h-auto text-sm mt-2">
            {authMode === "login" ? "Sign In to ASTRO" : "Create ASTRO Account"}
          </Button>
        </form>

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-black/[0.06] dark:border-white/[0.08]" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white dark:bg-[#15201B] px-2 text-neutral-400 font-semibold">Or continue with</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              login("google.user@astro.io", "demo", "Google User");
              showToast("Google Auth", "Authenticated via Google SSO.");
              setIsAuthModalOpen(false);
            }}
            className="flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
          >
            <Chrome className="w-4 h-4 text-rose-500" />
            Google
          </button>
          <button
            type="button"
            onClick={() => {
              login("github.dev@astro.io", "demo", "GitHub Developer");
              showToast("GitHub Auth", "Authenticated via GitHub OAuth.");
              setIsAuthModalOpen(false);
            }}
            className="flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
          >
            <Github className="w-4 h-4 text-neutral-800 dark:text-neutral-200" />
            GitHub
          </button>
        </div>
      </div>
    </ModalWrapper>
  );
}
