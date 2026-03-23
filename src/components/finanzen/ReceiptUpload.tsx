"use client";

import { useState, useRef } from "react";
import { Camera, Upload, Loader2 } from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { useToast } from "@/components/shared/Toast";

type Props = {
  onUpload: (path: string) => void;
  userId: string;
};

export function ReceiptUpload({ onUpload, userId }: Props) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast("Datei ist zu groß (max. 10 MB)", "error");
      return;
    }

    setUploading(true);
    try {
      const rawExt = file.name.includes(".") ? file.name.split(".").pop() : "bin";
      const ext = (rawExt || "bin").replace(/[^a-zA-Z0-9]/g, "").slice(0, 10);
      const path = `${userId}/receipts/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("documents").upload(path, file);
      if (error) throw error;
      onUpload(path);
      if (fileRef.current) fileRef.current.value = "";
      showToast("Beleg wurde hochgeladen");
    } catch {
      showToast("Fehler beim Hochladen", "error");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        onChange={handleFile}
        className="hidden"
        aria-label="Beleg hochladen"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
      >
        {uploading ? (
          <><Loader2 className="h-5 w-5 animate-spin" /> Wird hochgeladen...</>
        ) : (
          <><Camera className="h-5 w-5" /> <Upload className="h-5 w-5" /> Beleg hinzufügen</>
        )}
      </button>
    </div>
  );
}
