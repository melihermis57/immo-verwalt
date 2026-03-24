"use client";

import { useState, useEffect } from "react";
import { Type } from "lucide-react";

type TextSize = "normal" | "large" | "extra-large";

const OPTIONS: { value: TextSize; label: string; preview: string }[] = [
  { value: "normal", label: "Normal", preview: "1.125rem" },
  { value: "large", label: "Gro\u00df", preview: "1.25rem" },
  { value: "extra-large", label: "Sehr Gro\u00df", preview: "1.375rem" },
];

const SIZES: Record<TextSize, string> = {
  normal: "1.125rem",
  large: "1.25rem",
  "extra-large": "1.375rem",
};

export function TextSizeSelector() {
  const [active, setActive] = useState<TextSize>("normal");

  useEffect(() => {
    const saved = localStorage.getItem("immoverwalt_text_size") as TextSize;
    if (saved && saved in SIZES) {
      setActive(saved);
    }
  }, []);

  function handleSelect(size: TextSize) {
    setActive(size);
    localStorage.setItem("immoverwalt_text_size", size);
    document.documentElement.style.fontSize = SIZES[size];
  }

  return (
    <div className="rounded-2xl border-[1.5px] border-border bg-card p-5">
      <div className="mb-4 flex items-center gap-3">
        <Type className="h-5 w-5 text-muted-foreground" />
        <h3 className="text-[1.1rem] font-semibold">Schriftgr\u00f6\u00dfe</h3>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {OPTIONS.map((opt) => {
          const isActive = active === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              aria-pressed={isActive}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/50"
              }`}
            >
              <span
                style={{ fontSize: opt.preview }}
                className="font-bold leading-none"
                aria-hidden="true"
              >
                Aa
              </span>
              <span className="text-sm font-medium">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
