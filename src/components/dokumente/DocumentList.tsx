"use client";

import { useState } from "react";
import { FileText, Download, Trash2 } from "lucide-react";
import { getDocumentDownloadUrl, deleteDocumentAction } from "@/app/dokumente/actions";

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
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      const url = await getDocumentDownloadUrl(doc.file_path);
      window.open(url, "_blank");
    } catch {
      alert("Fehler beim Herunterladen.");
    } finally {
      setDownloading(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await deleteDocumentAction(doc.id, doc.file_path);
    } catch {
      alert("Fehler beim Löschen.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
      <FileText className="h-6 w-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{doc.title}</p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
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
          className="flex min-h-[36px] min-w-[36px] items-center justify-center text-muted-foreground hover:text-primary"
          title="Herunterladen"
        >
          <Download className="h-4 w-4" />
        </button>
        {confirmDelete ? (
          <span className="flex items-center gap-1">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="min-h-[36px] rounded-lg bg-urgent px-2 py-1 text-xs font-medium text-white"
            >
              {deleting ? "..." : "Ja"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="min-h-[36px] rounded-lg border border-border px-2 py-1 text-xs"
            >
              Nein
            </button>
          </span>
        ) : (
          <button
            onClick={handleDelete}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center text-muted-foreground hover:text-urgent"
            title="Löschen"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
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
