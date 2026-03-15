"use client";

import { useState } from "react";
import { FileText, Download, Trash2, Loader2 } from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { useToast } from "@/components/shared/Toast";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { removeReceipt } from "@/app/finanzen/actions";

type Props = {
  expenseId: string;
  path: string;
  onRemoved: () => void;
};

export function ReceiptPreview({ expenseId, path, onRemoved }: Props) {
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  async function handleDownload() {
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 60);
    if (error || !data?.signedUrl) {
      showToast("Beleg konnte nicht geladen werden", "error");
      return;
    }
    window.open(data.signedUrl, "_blank");
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await removeReceipt(expenseId);
      onRemoved();
      showToast("Beleg wurde entfernt");
    } catch {
      showToast("Fehler beim Löschen", "error");
    } finally {
      setDeleting(false);
      setShowDelete(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2">
        <FileText className="h-5 w-5 shrink-0 text-primary" />
        <span className="flex-1 truncate text-base">
          {path.endsWith(".pdf") ? "PDF-Beleg" : "Foto-Beleg"}
        </span>
        <button
          type="button"
          onClick={handleDownload}
          className="flex min-h-[48px] min-w-[48px] items-center justify-center"
          aria-label="Beleg herunterladen"
        >
          <Download className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setShowDelete(true)}
          disabled={deleting}
          className="flex min-h-[48px] min-w-[48px] items-center justify-center text-urgent"
          aria-label="Beleg löschen"
        >
          {deleting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
        </button>
      </div>
      <ConfirmDialog
        open={showDelete}
        title="Beleg löschen?"
        message="Der Beleg wird dauerhaft entfernt."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </>
  );
}
