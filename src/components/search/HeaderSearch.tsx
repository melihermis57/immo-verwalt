"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, FileText, Calendar, Building2, X } from "lucide-react";
import { searchGlobal, type SearchResult } from "@/lib/data/search";

const categoryLabels: Record<string, string> = {
  contract: "Vertrag",
  invoice: "Rechnung",
  correspondence: "Korrespondenz",
  insurance: "Versicherung",
  tax: "Steuer",
  other: "Sonstiges",
};

export function HeaderSearch() {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults(null);
      setShowResults(false);
      return;
    }
    setLoading(true);
    try {
      const r = await searchGlobal(q);
      setResults(r);
      setShowResults(true);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(value: string) {
    setQuery(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => doSearch(value), 300);
  }

  function openSearch() {
    setExpanded(true);
    // Focus input after animation
    setTimeout(() => inputRef.current?.focus(), 150);
  }

  function closeSearch() {
    setExpanded(false);
    setQuery("");
    setResults(null);
    setShowResults(false);
  }

  // Click outside + Escape to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeSearch();
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") closeSearch();
    }
    if (expanded) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [expanded]);

  const totalResults =
    (results?.properties.length || 0) +
    (results?.tenants.length || 0) +
    (results?.documents.length || 0) +
    (results?.events.length || 0);

  return (
    <>
    <style>{`
      @keyframes searchSlideIn {
        from { opacity: 0; transform: translateY(-8px); }
        to { opacity: 1; transform: translateY(0); }
      }
    `}</style>
    <div ref={containerRef} className="relative">
      {/* Collapsed: just the search icon button */}
      {!expanded && (
        <button
          onClick={openSearch}
          className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border-[1.5px] border-border transition-colors hover:bg-muted"
          aria-label="Suche öffnen"
        >
          <Search className="h-5 w-5 text-foreground" />
        </button>
      )}

      {/* Expanded: animated search bar */}
      {expanded && (
        <div
          className="fixed inset-x-0 top-0 z-50"
          style={{ animation: "searchSlideIn 200ms ease-out" }}
        >
          <div className="flex h-[56px] items-center gap-2 bg-white px-3 shadow-sm">
            <Search className="h-5 w-5 flex-shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Mieter, Immobilie, Dokument..."
              className="min-h-[48px] w-full bg-transparent text-base placeholder:text-muted-foreground/60 focus:outline-none"
              autoComplete="off"
            />
            {loading && (
              <div className="h-5 w-5 flex-shrink-0 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
            )}
            <button
              onClick={closeSearch}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg transition-colors hover:bg-muted"
              aria-label="Suche schließen"
            >
              <X className="h-5 w-5 text-foreground" />
            </button>
          </div>

          {/* Results dropdown */}
          {showResults && results && (
            <div className="mx-3 mt-1 max-h-[60vh] overflow-y-auto rounded-xl border-[1.5px] border-border bg-card shadow-lg">
              {/* Properties */}
              {results.properties.length > 0 && (
                <div>
                  <div className="px-3.5 pt-3 pb-1 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
                    IMMOBILIEN
                  </div>
                  {results.properties.map((p) => (
                    <Link
                      key={p.id}
                      href={`/immobilien/${p.id}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[0.9rem]">{p.name}</div>
                        <div className="text-[0.85rem] text-muted-foreground">
                          {p.street}{p.city ? `, ${p.city}` : ""}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {/* Tenants */}
              {results.tenants.length > 0 && (
                <div>
                  <div className="px-3.5 pt-3 pb-1 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
                    MIETER
                  </div>
                  {results.tenants.map((t) => (
                    <Link
                      key={t.id}
                      href={`/immobilien/${t.propertyId}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-[0.85rem] font-bold text-primary-foreground">
                        {t.firstName.charAt(0)}{t.lastName.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[0.9rem]">{t.firstName} {t.lastName}</div>
                        <div className="text-[0.85rem] text-muted-foreground">
                          {t.propertyName}{t.unitName ? `, ${t.unitName}` : ""}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {/* Documents */}
              {results.documents.length > 0 && (
                <div>
                  <div className="px-3.5 pt-3 pb-1 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
                    DOKUMENTE
                  </div>
                  {results.documents.map((d) => (
                    <Link
                      key={d.id}
                      href="/dokumente"
                      onClick={closeSearch}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[0.9rem]">{d.title}</div>
                        <div className="text-[0.85rem] text-muted-foreground">
                          {categoryLabels[d.category] || d.category}
                          {d.propertyName ? ` · ${d.propertyName}` : ""}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {/* Events */}
              {results.events.length > 0 && (
                <div>
                  <div className="px-3.5 pt-3 pb-1 text-[0.8rem] font-semibold tracking-widest text-muted-foreground">
                    TERMINE
                  </div>
                  {results.events.map((e) => (
                    <Link
                      key={e.id}
                      href="/kalender"
                      onClick={closeSearch}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[0.9rem]">{e.title}</div>
                        <div className="text-[0.85rem] text-muted-foreground">
                          {new Date(e.eventDate).toLocaleDateString("de-DE")}
                          {e.propertyName ? ` · ${e.propertyName}` : ""}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {/* No results */}
              {totalResults === 0 && query.length >= 2 && (
                <div className="px-4 py-6 text-center text-muted-foreground">
                  Keine Ergebnisse für &quot;{query}&quot;
                </div>
              )}

              <div className="h-1" />
            </div>
          )}
        </div>
      )}
    </div>
    </>
  );
}
