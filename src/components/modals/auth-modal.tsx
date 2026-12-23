"use client";

import React from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { useDashboard } from "@/context/dashboard-context";

/** Lets a signed-in user switch to another account. */
export function AuthModal() {
  const { isAuthModalOpen, setIsAuthModalOpen, authMode } = useDashboard();

  return (
    <ModalWrapper
      isOpen={isAuthModalOpen}
      onClose={() => setIsAuthModalOpen(false)}
      title={authMode === "login" ? "Sign in to ASTRO" : "Create your ASTRO Account"}
      description="Signing in here replaces the account you are using now."
      maxWidth="md"
    >
      <AuthForm onSignedIn={() => window.location.replace("/")} />
    </ModalWrapper>
  );
}
