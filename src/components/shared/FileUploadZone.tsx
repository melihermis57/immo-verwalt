"use client";

import { useState, useRef, type DragEvent } from "react";
import { Upload, Camera, FolderOpen, FileUp, AlertTriangle } from "lucide-react";

interface FileUploadZoneProps {
  onFileSelected: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
}

type QualityWarning = {
  message: string;
};

function checkImageQuality(file: File): Promise<QualityWarning[]> {
  return new Promise((resolve) => {
    const warnings: QualityWarning[] = [];
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(warnings);
        return;
      }

      // Scale down for performance (max 256px wide)
      const scale = Math.min(1, 256 / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const pixelCount = canvas.width * canvas.height;

      // Brightness check: average pixel brightness
      let totalBrightness = 0;
      for (let i = 0; i < data.length; i += 4) {
        totalBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
      }
      const avgBrightness = totalBrightness / pixelCount;
      if (avgBrightness < 40) {
        warnings.push({ message: "Foto ist zu dunkel." });
      }

      // Blur check via Laplacian variance
      // Convert to grayscale first
      const gray = new Float32Array(pixelCount);
      for (let i = 0; i < pixelCount; i++) {
        const idx = i * 4;
        gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }

      const w = canvas.width;
      const h = canvas.height;
      let laplacianSum = 0;
      let laplacianCount = 0;

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          const lap =
            -4 * gray[idx] +
            gray[idx - 1] +
            gray[idx + 1] +
            gray[idx - w] +
            gray[idx + w];
          laplacianSum += lap * lap;
          laplacianCount++;
        }
      }

      const laplacianVariance = laplacianCount > 0 ? laplacianSum / laplacianCount : 0;
      if (laplacianVariance < 50) {
        warnings.push({ message: "Foto ist etwas unscharf." });
      }

      URL.revokeObjectURL(url);
      resolve(warnings);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(warnings);
    };

    img.src = url;
  });
}

export function FileUploadZone({
  onFileSelected,
  accept = "application/pdf,image/jpeg,image/png",
  maxSizeMB = 10,
}: FileUploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<QualityWarning[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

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
      processFile(file);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    // Reset input so the same file can be re-selected
    if (e.target) e.target.value = "";
  }

  async function processFile(file: File) {
    setError("");
    setWarnings([]);

    // File size check
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`Datei ist zu groß (max. ${maxSizeMB} MB).`);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);

    // Quality check for images only (not PDFs)
    if (file.type.startsWith("image/")) {
      const qualityWarnings = await checkImageQuality(file);
      setWarnings(qualityWarnings);
    }

    onFileSelected(file);
  }

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? "border-primary bg-primary/5"
            : selectedFile
              ? "border-success bg-success/5"
              : "border-border hover:border-primary/50"
        }`}
        role="region"
        aria-label="Datei hierher ziehen zum Hochladen"
      >
        {selectedFile ? (
          <div>
            <FileUp className="mx-auto mb-2 h-8 w-8 text-success" />
            <p className="text-base font-semibold text-success">
              {selectedFile.name}
            </p>
            <p className="text-base text-muted-foreground">
              {(selectedFile.size / 1024).toFixed(0)} KB
            </p>
          </div>
        ) : (
          <div>
            <Upload className="mx-auto mb-2 h-8 w-8 text-primary" />
            <p className="text-base font-semibold text-primary">
              Dokument hierher ziehen
            </p>
            <p className="text-base text-muted-foreground">
              PDF, JPG, PNG &middot; max. {maxSizeMB} MB
            </p>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 border-border px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Camera className="h-5 w-5" />
          Foto aufnehmen
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 border-border px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <FolderOpen className="h-5 w-5" />
          Datei auswählen
        </button>
      </div>

      {/* Hidden inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        capture="environment"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Foto aufnehmen"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
        aria-label="Datei auswählen"
      />

      {/* Quality warnings (non-blocking) */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-xl border border-warning bg-warning/10 px-4 py-3"
              role="status"
            >
              <AlertTriangle className="h-5 w-5 flex-shrink-0 text-warning" />
              <p className="text-base text-warning">{w.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* Error message (blocking) */}
      {error && (
        <p className="text-base text-urgent" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
