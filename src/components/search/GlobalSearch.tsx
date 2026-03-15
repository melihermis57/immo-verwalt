"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Search, FileText, Calendar, User } from "lucide-react";
import { searchGlobal, type SearchResult } from "@/lib/data/search";

const categoryLabels: Record<string, string> = {
  contract: "Vertrag",
  invoice: "Rechnung",
  correspondence: "Korrespondenz",
  insurance: "Versicherung",
  tax: "Steuer",
  other: "Sonstiges",
};

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults(null);
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      const r = await searchGlobal(q);
      setResults(r);
      const hasResults =
        r.tenants.length > 0 || r.documents.length > 0 || r.events.length > 0;
      setOpen(hasResults);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(value: string) {
    setQuery(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => doSearch(value), 300);
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalResults =
    (results?.tenants.length || 0) +
    (results?.documents.length || 0) +
    (results?.events.length || 0);

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 rounded-xl border-[1.5px] border-border bg-card px-3.5 py-2.5 focus-within:ring-[3px] focus-within:ring-primary/20">
        <Search className="h-[18px] w-[18px] flex-shrink-0 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => {
            if (totalResults > 0) setOpen(true);
          }}
          placeholder="Mieter, Immobilie, Dokument suchen…"
          className="w-full bg-transparent text-[0.95rem] placeholder:text-muted-foreground/60 focus:outline-none"
        />
        {loading && (
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        )}
      </div>

      {open && results && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border-[1.5px] border-border bg-card shadow-lg">
          {/* Tenants */}
          {results.tenants.length > 0 && (
            <div>
              <div className="px-3.5 pt-3 pb-1 text-[0.72rem] font-semibold tracking-widest text-muted-foreground">
                MIETER
              </div>
              {results.tenants.map((t) => (
                <a
                  key={t.id}
                  href={`/immobilien/${t.propertyId}`}
                  className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-[0.8rem] font-bold text-primary-foreground">
                    {t.firstName.charAt(0)}
                    {t.lastName.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[0.9rem]">
                      {t.firstName} {t.lastName}
                    </div>
                    <div className="text-[0.78rem] text-muted-foreground">
                      {t.propertyName}
                      {t.unitName ? `, ${t.unitName}` : ""}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}

          {/* Documents */}
          {results.documents.length > 0 && (
            <div>
              <div className="px-3.5 pt-3 pb-1 text-[0.72rem] font-semibold tracking-widest text-muted-foreground">
                DOKUMENTE
              </div>
              {results.documents.map((d) => (
                <a
                  key={d.id}
                  href="/dokumente"
                  className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[0.9rem]">{d.title}</div>
                    <div className="text-[0.78rem] text-muted-foreground">
                      {categoryLabels[d.category] || d.category}
                      {d.propertyName ? ` · ${d.propertyName}` : ""}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}

          {/* Events */}
          {results.events.length > 0 && (
            <div>
              <div className="px-3.5 pt-3 pb-1 text-[0.72rem] font-semibold tracking-widest text-muted-foreground">
                TERMINE
              </div>
              {results.events.map((e) => (
                <a
                  key={e.id}
                  href="/kalender"
                  className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[0.9rem]">{e.title}</div>
                    <div className="text-[0.78rem] text-muted-foreground">
                      {new Date(e.eventDate).toLocaleDateString("de-DE")}
                      {e.propertyName ? ` · ${e.propertyName}` : ""}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}

          {/* No results fallback */}
          {totalResults === 0 && query.length >= 2 && (
            <div className="px-4 py-6 text-center text-muted-foreground">
              Keine Ergebnisse für &quot;{query}&quot;
            </div>
          )}

          <div className="h-1" />
        </div>
      )}
    </div>
  );
}
