"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import {
  generateRentIncreaseLetter,
  type RentIncreaseLetterData,
} from "@/lib/pdf/rent-increase-letter";

type GenerateLetterButtonProps = {
  data: RentIncreaseLetterData;
};

export function GenerateLetterButton({ data }: GenerateLetterButtonProps) {
  const [generating, setGenerating] = useState(false);

  async function handleGenerate() {
    setGenerating(true);
    try {
      const doc = generateRentIncreaseLetter(data);
      const filename = `Mieterhoehung_${data.tenantName.replace(/\s+/g, "_")}_${data.increaseDate}.pdf`;
      doc.save(filename);
    } catch (error) {
      console.error("PDF generation failed:", error);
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
