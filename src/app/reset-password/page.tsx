"use client";

import React, { useState } from "react";
import { AuthPage } from "@/components/auth/auth-page";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { passwordProblem } from "@/lib/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

// The recovery link signs the person in first, so the middleware only lets
// someone with a valid session reach this page.
export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password, confirmation);
    if (problem) {
      setError(problem);
      return;
    }
    setIsSaving(true);
    setError(null);
    const { error: updateError } = await getSupabaseBrowserClient().auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setIsSaving(false);
      return;
    }
    window.location.replace("/");
  };

  return (
    <AuthPage title="Choose a new password" description="You will stay signed in after saving it.">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <p role="alert" className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <PasswordInput id="new-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
        <PasswordInput id="confirm-password" label="Repeat new password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
        <Button type="submit" variant="primary" isLoading={isSaving} className="w-full py-3 h-auto text-sm mt-2">
          Save Password
        </Button>
      </form>
    </AuthPage>
  );
}
