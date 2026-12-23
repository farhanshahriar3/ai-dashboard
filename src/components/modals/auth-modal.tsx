"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { Lock, Mail, User, Sparkles, Github, Chrome, Check } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function AuthModal() {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authMode,
    setAuthMode,
    login,
    signup,
    loginWithOAuth,
  } = useDashboard();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    if (authMode === "login") {
      const result = await login(email.trim(), password);
      setIsSubmitting(false);
      if (!result.ok) {
        setErrorMessage(result.error || "Sign in failed.");
        return;
      }
      showToast("Welcome back!", `Signed in as ${email.trim()}.`);
      setIsAuthModalOpen(false);
    } else {
      const result = await signup(name.trim() || "New Member", email.trim(), password);
      setIsSubmitting(false);
      if (!result.ok) {
        setErrorMessage(result.error || "Account creation failed.");
        return;
      }
      if (result.needsEmailConfirmation) {
        showToast(
          "Confirm your email",
          "Check your inbox to verify your account before signing in."
        );
      } else {
        showToast("Account Created!", `Welcome to ASTRO, ${name.trim() || email.trim()}.`);
      }
      setIsAuthModalOpen(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    setErrorMessage(null);
    const result = await loginWithOAuth(provider);
    if (!result.ok) {
      setErrorMessage(result.error || `${provider} sign-in failed.`);
    }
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

        {/* Error banner */}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
            {errorMessage}
          </div>
        )}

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
            onClick={() => handleOAuth("google")}
            className="flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
          >
            <Chrome className="w-4 h-4 text-rose-500" />
            Google
          </button>
          <button
            type="button"
            onClick={() => handleOAuth("github")}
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
