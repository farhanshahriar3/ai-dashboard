"use client";

import React, { useEffect, useState } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthPage } from "@/components/auth/auth-page";
import { useDashboard } from "@/context/dashboard-context";
import { safeNextPath } from "@/lib/auth";

export default function LoginPage() {
  const { authMode, setAuthMode } = useDashboard();
  const [next, setNext] = useState("/");
  const [linkResult, setLinkResult] = useState<"failed" | "confirmed" | "invited" | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNext(safeNextPath(params.get("next")));
    if (params.has("error")) setLinkResult("failed");
    else if (params.has("confirmed")) setLinkResult("confirmed");
    else if (params.has("invited")) {
      setLinkResult("invited");
      setAuthMode("signup");
    }
    // A confirmation link can leave tokens after the "#". Take them out of the
    // address bar and browser history.
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, [setAuthMode]);

  return (
    <AuthPage
      title={authMode === "login" ? "Sign in to ASTRO" : "Create your ASTRO Account"}
      description="Run your orders, stock, finances and projects in one place."
    >
      {linkResult === "confirmed" && (
        <p role="status" className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          Your email is confirmed. Sign in to continue.
        </p>
      )}
      {linkResult === "invited" && (
        <p role="status" className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          You were invited to join a team. Use the email address your invitation is for. If you already
          have an account, choose Sign In.
        </p>
      )}
      {linkResult === "failed" && (
        <p role="alert" className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-300">
          That link has expired, was already used, or was opened in a different browser. If you were
          confirming your email, try signing in. If you were resetting your password, request a new link.
        </p>
      )}
      {/* A full page load starts the workspace with no data from before. */}
      <AuthForm nextPath={next} onSignedIn={() => window.location.replace(next)} />
    </AuthPage>
  );
}
