"use client";

import { useState, useRef, useEffect } from "react";
import { Info } from "lucide-react";
import { legalTerms } from "@/lib/legal-terms";

type LegalTooltipProps = {
  term: keyof typeof legalTerms;
  children: React.ReactNode;
};

export function LegalTooltip({ term, children }: LegalTooltipProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  const entry = legalTerms[term];

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  if (!entry) return <>{children}</>;

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 border-b border-dashed border-primary text-primary hover:text-primary/80 transition-colors"
        aria-expanded={open}
        aria-describedby={`tooltip-${term}`}
      >
        {children}
        <Info className="inline h-4 w-4 flex-shrink-0" />
      </button>

      {open && (
        <span
          id={`tooltip-${term}`}
          role="tooltip"
          className="absolute left-0 top-full z-50 mt-2 w-[280px] rounded-xl bg-foreground p-4 text-background shadow-lg sm:w-[320px]"
        >
          <span className="block text-[1rem] font-bold mb-1">{entry.title}</span>
          <span className="block text-[0.9rem] leading-relaxed">{entry.explanation}</span>
          <span className="mt-2 block text-[0.85rem] opacity-70">
            Tippen zum Schließen
          </span>
        </span>
      )}
    </span>
  );
}
