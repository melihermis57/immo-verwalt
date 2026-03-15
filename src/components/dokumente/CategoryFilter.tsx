"use client";

import { useRouter, useSearchParams } from "next/navigation";

const categories = [
  { value: "", label: "Alle" },
  { value: "contract", label: "Verträge" },
  { value: "invoice", label: "Rechnungen" },
  { value: "correspondence", label: "Korrespondenz" },
  { value: "insurance", label: "Versicherung" },
  { value: "tax", label: "Steuer" },
  { value: "other", label: "Sonstiges" },
];

export function CategoryFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("category") ?? "";

  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {categories.map((cat) => (
        <button
          key={cat.value}
          onClick={() => {
            const params = new URLSearchParams(searchParams);
            if (cat.value) params.set("category", cat.value);
            else params.delete("category");
            router.push(`/dokumente?${params.toString()}`);
          }}
          className={`shrink-0 rounded-full border px-4 py-2 min-h-[48px] text-[0.9rem] font-medium transition-colors ${
            current === cat.value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-muted"
          }`}
        >
          {cat.label}
        </button>
      ))}
    </div>
  );
}
