"use client";

import { useEffect, useRef, useCallback } from "react";
import { AlertTriangle } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Ja, löschen",
  cancelLabel = "Abbrechen",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Stable callback ref to avoid effect re-runs
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  const handleCancel = useCallback(() => {
    onCancelRef.current();
  }, []);

  // Lock body scroll + Escape key + focus management
  useEffect(() => {
    if (!open) return;

    // Store previously focused element
    previousFocusRef.current = document.activeElement as HTMLElement;

    document.body.style.overflow = "hidden";

    // Auto-focus cancel button (safer default for destructive dialogs)
    setTimeout(() => cancelRef.current?.focus(), 50);

    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") handleCancel();
    }
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleEscape);
      // Return focus to previously focused element
      previousFocusRef.current?.focus();
    };
  }, [open, handleCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCancel();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-background p-6 shadow-xl">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-urgent/10">
            <AlertTriangle className="h-5 w-5 text-urgent" />
          </div>
          <div>
            <h3 className="text-[1.1rem] font-bold">{title}</h3>
            <p className="mt-1 text-muted-foreground">{message}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={handleCancel}
            disabled={loading}
            className="min-h-[48px] flex-1 rounded-xl border-[1.5px] border-border px-4 py-2 font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="min-h-[48px] flex-1 rounded-xl bg-urgent px-4 py-2 font-semibold text-white transition-colors hover:bg-urgent/90 disabled:opacity-50"
          >
            {loading ? "Wird gelöscht..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
