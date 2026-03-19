import { jsPDF } from "jspdf";

export type RentIncreaseLetterData = {
  // Absender
  senderName: string;
  // Empfänger
  tenantName: string;
  tenantAddress: string;
  // Immobilie
  propertyAddress: string;
  unitName: string;
  // Mieterhöhung
  oldRent: number;
  newRent: number;
  increaseDate: string;
  legalBasis: string;
  consentDeadline?: string; // Überlegungsfrist end date
  modernisierungCosts?: number;
  modernisierungDescription?: string;
};

const legalBasisLabels: Record<string, string> = {
  mietspiegel: "den qualifizierten Mietspiegel der Gemeinde gemäß § 558c BGB",
  gutachten: "ein Sachverständigengutachten gemäß § 558a Abs. 2 Nr. 1 BGB",
  vergleichswohnungen: "die Benennung von Vergleichswohnungen gemäß § 558a Abs. 2 Nr. 3 BGB",
  modernisierung: "durchgeführte Modernisierungsmaßnahmen gemäß § 559 BGB",
};

export function generateRentIncreaseLetter(
  data: RentIncreaseLetterData
): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const margin = 25;
  const pageWidth = 210;
  const contentWidth = pageWidth - 2 * margin;
  let y = margin;

  // Helper: add text and return new y
  function addText(
    text: string,
    fontSize: number,
    opts?: { bold?: boolean; maxWidth?: number }
  ) {
    doc.setFontSize(fontSize);
    if (opts?.bold) {
      doc.setFont("helvetica", "bold");
    } else {
      doc.setFont("helvetica", "normal");
    }
    const lines = doc.splitTextToSize(text, opts?.maxWidth || contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * (fontSize * 0.4) + 2;
  }

  // Absender
  addText(data.senderName, 10);
  y += 5;

  // Empfänger
  addText(data.tenantName, 11, { bold: true });
  addText(data.tenantAddress, 11);
  y += 10;

  // Datum
  const today = new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(today, pageWidth - margin, y, { align: "right" });
  y += 10;

  // Betreff
  const betreff = data.legalBasis === "modernisierung"
    ? "Mieterhöhung nach Modernisierung gemäß § 559 BGB"
    : "Mieterhöhungsverlangen gemäß § 558 BGB";
  addText(betreff, 13, { bold: true });
  y += 5;

  // Anrede
  addText("Sehr geehrte/r " + data.tenantName + ",", 11);
  y += 3;

  // Text
  const increaseAmount = data.newRent - data.oldRent;
  const increasePercent = ((increaseAmount / data.oldRent) * 100).toFixed(1);
  const increaseDateFormatted = new Date(data.increaseDate).toLocaleDateString(
    "de-DE",
    { day: "2-digit", month: "long", year: "numeric" }
  );

  addText(
    `hiermit mache ich von meinem Recht auf Mieterhöhung gemäß § 558 BGB Gebrauch und bitte Sie, einer Erhöhung der Nettokaltmiete für die Wohnung ${data.unitName} in ${data.propertyAddress} zuzustimmen.`,
    11
  );
  y += 3;

  addText("Die Mieterhöhung im Einzelnen:", 11, { bold: true });
  y += 2;

  // Tabelle
  const col1 = margin;
  const col2 = margin + 80;

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");

  doc.text("Bisherige Nettokaltmiete:", col1, y);
  doc.text(`${data.oldRent.toFixed(2)} €`, col2, y);
  y += 6;

  doc.text("Neue Nettokaltmiete:", col1, y);
  doc.setFont("helvetica", "bold");
  doc.text(`${data.newRent.toFixed(2)} €`, col2, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.text("Erhöhungsbetrag:", col1, y);
  doc.text(`${increaseAmount.toFixed(2)} € (+${increasePercent}%)`, col2, y);
  y += 6;

  doc.text("Erhöhung ab:", col1, y);
  doc.text(increaseDateFormatted, col2, y);
  y += 10;

  const basisLabel =
    legalBasisLabels[data.legalBasis] || data.legalBasis;

  addText(
    `Die Erhöhung ist begründet durch ${basisLabel}. Die neue Miete liegt innerhalb der ortsüblichen Vergleichsmiete und überschreitet nicht die Kappungsgrenze gemäß § 558 Abs. 3 BGB.`,
    11
  );
  y += 3;

  if (data.consentDeadline) {
    const deadlineFormatted = new Date(data.consentDeadline).toLocaleDateString(
      "de-DE",
      { day: "2-digit", month: "long", year: "numeric" }
    );
    addText(
      `Gemäß § 558b BGB bitte ich Sie, der Mieterhöhung bis zum ${deadlineFormatted} zuzustimmen. Die erhöhte Miete ist dann ab dem ${increaseDateFormatted} zu entrichten.`,
      11
    );
  } else {
    addText(
      `Gemäß § 558b BGB bitte ich Sie, der Mieterhöhung bis zum Ablauf des zweiten Kalendermonats nach Zugang dieses Schreibens zuzustimmen. Die erhöhte Miete ist dann ab dem ${increaseDateFormatted} zu entrichten.`,
      11
    );
  }
  y += 3;

  if (data.legalBasis === "modernisierung") {
    addText(
      "Hinweis: Sollte die Mieterhöhung für Sie eine besondere Härte darstellen, können Sie gemäß § 559 Abs. 4 BGB Einwendungen geltend machen.",
      10
    );
    y += 3;
  }

  addText(
    "Sollten Sie Fragen haben, stehe ich Ihnen gerne zur Verfügung.",
    11
  );
  y += 8;

  addText("Mit freundlichen Grüßen", 11);
  y += 10;

  addText(data.senderName, 11, { bold: true });

  // Footer
  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(128, 128, 128);
  doc.text(
    "Erstellt mit ImmoVerwalt — Immobilienverwaltungssoftware",
    pageWidth / 2,
    285,
    { align: "center" }
  );

  return doc;
}
