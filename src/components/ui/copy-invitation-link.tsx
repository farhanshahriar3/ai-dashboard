"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { invitationLink } from "@/lib/team";

export function CopyInvitationLink() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invitationLink());
      setCopied(true);
    } catch {
      // The browser refused. The link is selectable in the field.
    }
  };

  return (
    <div className="flex items-center gap-2">
      <input
        readOnly
        aria-label="Invitation link"
        value={invitationLink()}
        onFocus={(e) => e.target.select()}
        className={inputClass}
      />
      <Button type="button" onClick={() => void handleCopy()} className="shrink-0">
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
