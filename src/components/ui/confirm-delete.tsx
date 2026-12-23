"use client";

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Asks once more, in place, before something that cannot easily be undone. */
export function ConfirmDelete({
  question,
  onConfirm,
  label = "Delete",
}: {
  question: string;
  onConfirm: () => Promise<void>;
  label?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <Button type="button" variant="ghost" onClick={() => setAsking(true)}>
        {label !== "Make Owner" && <Trash2 className="w-4 h-4" />}
        {label}
      </Button>
    );
  }
  return (
    <div role="alertdialog" aria-label={question} className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-neutral-600 dark:text-neutral-300">{question}</span>
      <Button
        type="button"
        variant="danger"
        size="sm"
        isLoading={busy}
        onClick={async () => {
          setBusy(true);
          await onConfirm();
          setBusy(false);
          setAsking(false);
        }}
      >
        {label}
      </Button>
      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </div>
  );
}
