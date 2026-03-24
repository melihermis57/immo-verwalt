"use client";

import { useState, useMemo } from "react";
import { Eye, EyeOff } from "lucide-react";

interface DocumentPreviewProps {
  file: File;
  className?: string;
}

export function DocumentPreview({ file, className }: DocumentPreviewProps) {
  const [visible, setVisible] = useState(false);

  const url = useMemo(() => URL.createObjectURL(file), [file]);

  const isPdf = file.type === "application/pdf";
  const isImage = file.type.startsWith("image/");

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-border px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        aria-expanded={visible}
      >
        {visible ? (
          <>
            <EyeOff className="h-5 w-5" />
            Dokument ausblenden
          </>
        ) : (
          <>
            <Eye className="h-5 w-5" />
            Dokument anzeigen
          </>
        )}
      </button>

      {visible && (
        <div className="mt-3 overflow-hidden rounded-xl border border-border">
          {isPdf && (
            <embed
              src={url}
              type="application/pdf"
              className="h-[400px] w-full"
              title="Dokumentvorschau"
            />
          )}
          {isImage && (
            <img
              src={url}
              alt="Dokumentvorschau"
              className="max-h-[400px] w-full object-contain"
            />
          )}
          {!isPdf && !isImage && (
            <p className="p-4 text-base text-muted-foreground">
              Vorschau nicht verfügbar für diesen Dateityp.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
