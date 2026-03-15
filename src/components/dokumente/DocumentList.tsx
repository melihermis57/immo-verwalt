"use client";

import { useState } from "react";
import { FileText, Download, Trash2 } from "lucide-react";
import { getDocumentDownloadUrl, deleteDocumentAction } from "@/app/dokumente/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/Toast";

const categoryLabels: Record<string, string> = {
  contract: "Vertrag",
  invoice: "Rechnung",
  correspondence: "Korrespondenz",
  insurance: "Versicherung",
  tax: "Steuer",
  other: "Sonstiges",
};

type Document = {
  id: string;
  title: string;
  category: string;
  file_size: number;
  mime_type: string;
  file_path: string;
  uploaded_at: string;
  property?: { name: string } | null;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DocumentCard({ doc }: { doc: Document }) {
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const { showToast } = useToast();

  async function handleDownload() {
    setDownloading(true);
    try {
      const url = await getDocumentDownloadUrl(doc.file_path);
      window.open(url, "_blank");
    } catch {
      showToast("Fehler beim Herunterladen", "error");
    } finally {
      setDownloading(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteDocumentAction(doc.id, doc.file_path);
      setShowDeleteDialog(false);
      showToast("Dokument wurde gelöscht");
    } catch {
      showToast("Fehler beim Löschen", "error");
      setDeleting(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
      <FileText className="h-6 w-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{doc.title}</p>
        <div className="flex items-center gap-2 text-[0.85rem] text-muted-foreground">
          <span className="rounded bg-muted px-1.5 py-0.5 text-[0.8rem]">
            {categoryLabels[doc.category] ?? doc.category}
          </span>
          <span>{formatFileSize(doc.file_size)}</span>
          {doc.property?.name && <span>• {doc.property.name}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="flex min-h-[48px] min-w-[48px] items-center justify-center text-muted-foreground hover:text-primary"
          title="Herunterladen"
          aria-label="Dokument herunterladen"
        >
          <Download className="h-5 w-5" />
        </button>
        <button
          onClick={() => setShowDeleteDialog(true)}
          className="flex min-h-[48px] min-w-[48px] items-center justify-center text-muted-foreground hover:text-urgent"
          title="Löschen"
          aria-label="Dokument löschen"
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
      <ConfirmDialog
        open={showDeleteDialog}
        title="Dokument löschen?"
        message={`„${doc.title}" wird dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
      />
    </div>
  );
}

export function DocumentList({ documents }: { documents: Document[] }) {
  if (documents.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
        <FileText className="mx-auto mb-2 h-8 w-8" />
        <p>Keine Dokumente gefunden.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <DocumentCard key={doc.id} doc={doc} />
      ))}
    </div>
  );
}
