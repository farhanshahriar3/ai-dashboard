"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { Smartphone, Apple, Play, QrCode, Copy, Check } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function DownloadAppModal() {
  const { isDownloadAppOpen, setIsDownloadAppOpen } = useDashboard();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const appLink = "https://astro.io/download/app-v2.4.apk";

  const handleCopy = () => {
    navigator.clipboard.writeText(appLink);
    setCopied(true);
    showToast("Link Copied", "App download link copied to your clipboard.");
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <ModalWrapper
      isOpen={isDownloadAppOpen}
      onClose={() => setIsDownloadAppOpen(false)}
      title="Download ASTRO Mobile"
      description="Track workspace projects, log sprint hours, and sync on-the-go with iOS & Android."
      maxWidth="md"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row items-center gap-5 p-5 rounded-3xl bg-neutral-50 dark:bg-[#16231D] border border-neutral-200/80 dark:border-neutral-700">
          <div className="w-32 h-32 bg-white dark:bg-[#0D1612] p-2 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col items-center justify-center shrink-0">
            {/* Styled QR Code representation */}
            <div className="w-full h-full border-2 border-dashed border-emerald-500/50 rounded-xl flex flex-col items-center justify-center p-2 text-center bg-emerald-50/50 dark:bg-emerald-950/20">
              <QrCode className="w-12 h-12 text-emerald-700 dark:text-emerald-400" />
              <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 mt-1">Scan to Install</span>
            </div>
          </div>

          <div className="space-y-2 text-center sm:text-left">
            <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Instant Mobile Experience
            </h4>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Scan with your phone camera or download directly from official store links below.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 justify-center sm:justify-start">
              <button
                onClick={() => showToast("iOS App Store", "Redirecting to App Store...")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                <Apple className="w-3.5 h-3.5" />
                iOS Store
              </button>
              <button
                onClick={() => showToast("Google Play", "Redirecting to Google Play Store...")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Store
              </button>
            </div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-neutral-100 dark:bg-[#1C2C24] border border-neutral-200/70 dark:border-neutral-700 flex items-center justify-between gap-3">
          <span className="text-xs text-neutral-600 dark:text-neutral-300 font-mono truncate">{appLink}</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy Link"}
          </button>
        </div>

        <div className="flex justify-end pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Button variant="secondary" onClick={() => setIsDownloadAppOpen(false)}>
            Close
          </Button>
        </div>
      </div>
    </ModalWrapper>
  );
}
