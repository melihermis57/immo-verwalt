"use client";

import { useState } from "react";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadDocumentAction } from "@/app/dokumente/actions";

const categories = [
  { value: "contract", label: "Vertrag" },
  { value: "invoice", label: "Rechnung" },
  { value: "correspondence", label: "Korrespondenz" },
  { value: "insurance", label: "Versicherung" },
  { value: "tax", label: "Steuer" },
  { value: "other", label: "Sonstiges" },
];

export function UploadDialog({ properties }: { properties: Array<{ id: string; name: string }> }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    try {
      await uploadDocumentAction(formData);
      setOpen(false);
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="w-full max-w-lg rounded-t-2xl bg-background p-6 sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.5rem] font-bold">Dokument hochladen</h2>
              <button onClick={() => setOpen(false)} className="min-h-[48px] min-w-[48px] flex items-center justify-center">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="doc-title">Titel</Label>
                <Input id="doc-title" name="title" required placeholder="z.B. Mietvertrag Müller" />
              </div>
              <div>
                <Label htmlFor="doc-category">Kategorie</Label>
                <select
                  id="doc-category"
                  name="category"
                  className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              {properties.length > 0 && (
                <div>
                  <Label htmlFor="doc-property">Immobilie (optional)</Label>
                  <select
                    id="doc-property"
                    name="property_id"
                    className="flex min-h-[48px] w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                  >
                    <option value="">Keine Zuordnung</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <Label htmlFor="doc-file">Datei (PDF, JPG, PNG, max. 10 MB)</Label>
                <Input
                  id="doc-file"
                  name="file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  required
                  className="min-h-[48px] pt-3"
                />
              </div>
              {error && <p className="text-urgent">{error}</p>}
              <Button type="submit" className="w-full min-h-[48px]" disabled={loading}>
                {loading ? "Wird hochgeladen..." : "Hochladen"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
