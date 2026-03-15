"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteEventAction } from "@/app/kalender/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/Toast";

export function DeleteEventButton({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  async function handleDelete() {
    setLoading(true);
    try {
      await deleteEventAction(eventId);
      setOpen(false);
      showToast("Termin wurde gelöscht");
    } catch {
      showToast("Fehler beim Löschen", "error");
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-urgent"
        title="Löschen"
        aria-label="Termin löschen"
      >
        <Trash2 className="h-5 w-5" />
      </button>
      <ConfirmDialog
        open={open}
        title="Termin löschen?"
        message="Dieser Termin wird dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden."
        loading={loading}
        onConfirm={handleDelete}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
