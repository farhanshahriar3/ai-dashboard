"use client";

import React, { useState } from "react";
import { Chrome, Github, Mail, User } from "lucide-react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/dashboard-context";
import { passwordProblem } from "@/lib/auth";

interface AuthFormProps {
  /** Where to go after Google or GitHub sign-in. */
  nextPath?: string;
  onSignedIn: () => void;
}

export function AuthForm({ nextPath = "/", onSignedIn }: AuthFormProps) {
  const {
    authMode,
    setAuthMode,
    login,
    signup,
    loginWithOAuth,
    resendConfirmation,
    requestPasswordReset,
  } = useDashboard();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showResult = (error: string | null, success: string | null = null) => {
    setErrorMessage(error);
    setNotice(success);
    setCanResend(false);
  };

  const switchMode = (mode: "login" | "signup") => {
    setAuthMode(mode);
    showResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = authMode === "signup" ? passwordProblem(password) : null;
    showResult(problem);
    if (problem) return;

    setIsSubmitting(true);
    const result =
      authMode === "login"
        ? await login(email.trim(), password)
        : await signup(name.trim(), email.trim(), password);

    if (result.ok && !result.needsEmailConfirmation) {
      onSignedIn();
      return;
    }

    setIsSubmitting(false);
    if (!result.ok) {
      showResult(result.error || "Something went wrong. Please try again.");
      setCanResend(Boolean(result.emailNotConfirmed));
      return;
    }
    setAuthMode("login");
    setPassword("");
    showResult(null, `We sent a link to ${email.trim()}. Open it in this browser to confirm your account.`);
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      showResult("Enter your email above, then choose Forgot again.");
      return;
    }
    setIsSubmitting(true);
    const result = await requestPasswordReset(email.trim());
    setIsSubmitting(false);
    // The same words for known and unknown addresses, so nobody can use this
    // to find out who has an account.
    showResult(
      result.ok ? null : result.error || "Could not send the email.",
      result.ok ? `If ${email.trim()} has an account, a reset link is on its way. Open it in this browser.` : null
    );
  };

  const handleResend = async () => {
    const result = await resendConfirmation(email.trim());
    showResult(
      result.ok ? null : result.error || "Could not send the email.",
      result.ok ? `We sent a new link to ${email.trim()}.` : null
    );
  };

  const handleOAuth = async (provider: "google" | "github") => {
    showResult(null);
    const result = await loginWithOAuth(provider, nextPath);
    if (!result.ok) showResult(result.error || `${provider} sign-in failed.`);
  };

  return (
    <div className="space-y-4">
      {/* Auth Mode Tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-neutral-100 dark:bg-[#1A2621]">
        <button
          type="button"
          onClick={() => switchMode("login")}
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
          onClick={() => switchMode("signup")}
          className={`py-2 text-xs font-bold rounded-xl transition-all ${
            authMode === "signup"
              ? "bg-white dark:bg-[#121D17] text-neutral-900 dark:text-neutral-50 shadow-sm"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          Create Account
        </button>
      </div>

      {errorMessage && (
        <div role="alert" className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
          {errorMessage}
          {canResend && (
            <button type="button" onClick={handleResend} className="block mt-1.5 underline font-semibold">
              Send the confirmation email again
            </button>
          )}
        </div>
      )}
      {notice && (
        <div role="status" className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {notice}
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
                aria-label="Full name"
                autoComplete="name"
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
              aria-label="Email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <PasswordInput
          id="auth-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete={authMode === "login" ? "current-password" : "new-password"}
          action={
            authMode === "login" && (
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={isSubmitting}
                className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
              >
                Forgot?
              </button>
            )
          }
        />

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
  );
}
