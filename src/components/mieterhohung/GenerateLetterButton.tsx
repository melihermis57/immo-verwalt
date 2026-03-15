"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import {
  generateRentIncreaseLetter,
  type RentIncreaseLetterData,
} from "@/lib/pdf/rent-increase-letter";
import { useToast } from "@/components/shared/Toast";

type GenerateLetterButtonProps = {
  data: RentIncreaseLetterData;
};

export function GenerateLetterButton({ data }: GenerateLetterButtonProps) {
  const [generating, setGenerating] = useState(false);
  const { showToast } = useToast();

  async function handleGenerate() {
    setGenerating(true);
    try {
      const doc = generateRentIncreaseLetter(data);
      const filename = `Mieterhoehung_${data.tenantName.replace(/\s+/g, "_")}_${data.increaseDate}.pdf`;
      doc.save(filename);
      showToast("Brief wurde erstellt");
    } catch {
      showToast("Fehler beim Erstellen des Briefs", "error");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <button
      onClick={handleGenerate}
      disabled={generating}
      className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[1.5px] border-border bg-card px-4 py-2 font-semibold text-primary transition-colors hover:bg-muted disabled:opacity-50"
    >
      <FileDown className="h-5 w-5" />
      {generating ? "Wird erstellt…" : "Brief erstellen (PDF)"}
    </button>
  );
}
