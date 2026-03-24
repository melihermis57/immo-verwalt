"use client";

interface ExtractedFieldProps {
  children: React.ReactNode;
  fieldName: string;
  snippet?: string;
  confidence?: number;
  extractedFields: string[];
}

export function ExtractedField({
  children,
  fieldName,
  snippet,
  confidence,
  extractedFields,
}: ExtractedFieldProps) {
  const isExtracted = extractedFields.includes(fieldName);

  if (!isExtracted) {
    return <>{children}</>;
  }

  const isHighConfidence = confidence !== undefined && confidence >= 0.85;
  const isMediumConfidence =
    confidence !== undefined && confidence >= 0.5 && confidence < 0.85;

  const borderClass = isHighConfidence
    ? "border-primary"
    : isMediumConfidence
      ? "border-warning"
      : "border-primary";

  const snippetLabel = isMediumConfidence && snippet
    ? `Bitte pruefen: ${snippet}`
    : snippet || "";

  const ariaLabel = snippet
    ? `Automatisch erkannt: ${snippet}`
    : "Automatisch erkannt";

  return (
    <div
      className={`rounded-xl border-2 ${borderClass} p-3`}
      aria-description={ariaLabel}
    >
      {children}
      {snippet && (
        <p
          className={`mt-1 text-base ${
            isMediumConfidence ? "text-warning" : "text-muted-foreground"
          }`}
        >
          {isMediumConfidence ? "\u26A0 Bitte pr\u00FCfen: " : ""}
          {snippet}
        </p>
      )}
    </div>
  );
}
