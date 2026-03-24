"use client";

import { useState, useRef, type DragEvent } from "react";
import { Upload, X, FileUp, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadDocumentAction } from "@/app/dokumente/actions";
import { useToast } from "@/components/shared/Toast";
import Link from "next/link";

const categories = [
  { value: "contract", label: "Vertrag" },
  { value: "invoice", label: "Rechnung" },
  { value: "correspondence", label: "Korrespondenz" },
  { value: "insurance", label: "Versicherung" },
  { value: "tax", label: "Steuer" },
  { value: "other", label: "Sonstiges" },
];

type PropertyWithTenants = {
  id: string;
  name: string;
  tenants?: Array<{
    id: string;
    first_name: string;
    last_name: string;
    unitName?: string;
  }>;
};

export function UploadDialog({
  properties,
}: {
  properties: PropertyWithTenants[];
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("contract");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  const selectedProperty = properties.find((p) => p.id === selectedPropertyId);
  const tenants = selectedProperty?.tenants || [];

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    setDragging(true);
  }

  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      const validTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
      ];
      if (!validTypes.includes(file.type)) {
        setError("Nur PDF, JPG und PNG Dateien erlaubt.");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError("Datei zu groß (max. 10 MB).");
        return;
      }
      setDroppedFile(file);
      setError("");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setDroppedFile(file);
      setError("");
    }
  }

  function resetAndClose() {
    setOpen(false);
    setDroppedFile(null);
    setError("");
    setSelectedPropertyId("");
    setSelectedCategory("contract");
    setDragging(false);
  }

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      // If file was dropped, add it to formData
      if (droppedFile) {
        formData.set("file", droppedFile);
      }
      await uploadDocumentAction(formData);
      resetAndClose();
      showToast("Dokument wurde hochgeladen");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fehler beim Upload");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full min-h-[48px]">
        <Upload className="mr-2 h-5 w-5" />
        Dokument hochladen
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label="Dokument hochladen">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Dokument hochladen</h2>
              <button
                onClick={resetAndClose}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Drop Zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`mb-4 cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                dragging
                  ? "border-primary bg-primary/5"
                  : droppedFile
                    ? "border-success bg-success/5"
                    : "border-border hover:border-primary/50"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                className="hidden"
              />
              {droppedFile ? (
                <div>
                  <FileUp className="mx-auto mb-2 h-8 w-8 text-success" />
                  <p className="font-semibold text-success">
                    {droppedFile.name}
                  </p>
                  <p className="text-base text-muted-foreground">
                    {(droppedFile.size / 1024).toFixed(0)} KB
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDroppedFile(null);
                    }}
                    className="mt-2 text-base text-muted-foreground underline hover:text-foreground"
                  >
                    Andere Datei wählen
                  </button>
                </div>
              ) : (
                <div>
                  <Upload className="mx-auto mb-2 h-8 w-8 text-primary" />
                  <p className="font-semibold text-primary">
                    Dokument hierher ziehen
                  </p>
                  <p className="text-base text-muted-foreground">
                    oder klicken zum Auswählen
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground/70">
                    PDF, JPG, PNG · max. 10 MB
                  </p>
                </div>
              )}
            </div>

            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="doc-title">Titel</Label>
                <Input
                  id="doc-title"
                  name="title"
                  required
                  placeholder="z.B. Mietvertrag Müller"
                  defaultValue={
                    droppedFile
                      ? droppedFile.name.replace(/\.[^.]+$/, "")
                      : ""
                  }
                />
              </div>
              <div>
                <Label htmlFor="doc-category">Kategorie</Label>
                <select
                  id="doc-category"
                  name="category"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              {properties.length > 0 && (
                <div>
                  <Label htmlFor="doc-property">Immobilie (optional)</Label>
                  <select
                    id="doc-property"
                    name="property_id"
                    value={selectedPropertyId}
                    onChange={(e) => setSelectedPropertyId(e.target.value)}
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Keine Zuordnung</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {tenants.length > 0 && (
                <div>
                  <Label htmlFor="doc-tenant">Mieter (optional)</Label>
                  <select
                    id="doc-tenant"
                    name="tenant_id"
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Keine Zuordnung</option>
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.first_name} {t.last_name}
                        {t.unitName ? ` (${t.unitName})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Hidden file input for form submission when no drag&drop */}
              {!droppedFile && (
                <div>
                  <Label htmlFor="doc-file">
                    Datei (PDF, JPG, PNG, max. 10 MB)
                  </Label>
                  <Input
                    id="doc-file"
                    name="file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    required
                    className="min-h-[48px] pt-3"
                  />
                </div>
              )}

              {error && <p className="text-urgent">{error}</p>}

              {selectedCategory === "contract" && (
                <div className="flex gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <p className="text-base">
                    Möchten Sie den Mietvertrag stattdessen auf der{" "}
                    <Link href="/immobilien" className="font-semibold text-primary underline">
                      Immobilien-Seite
                    </Link>{" "}
                    hochladen? Dort werden die Daten automatisch erkannt und eine Immobilie angelegt.
                  </p>
                </div>
              )}

              {selectedCategory === "invoice" && (
                <div className="flex gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <p className="text-base">
                    Möchten Sie die Rechnung auf der{" "}
                    <Link href="/finanzen" className="font-semibold text-primary underline">
                      Finanzen-Seite
                    </Link>{" "}
                    hochladen? Dort werden Betrag und Datum automatisch erkannt.
                  </p>
                </div>
              )}

              <Button
                type="submit"
                className="w-full min-h-[48px]"
                disabled={loading}
              >
                {loading ? "Wird hochgeladen..." : "Hochladen"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
