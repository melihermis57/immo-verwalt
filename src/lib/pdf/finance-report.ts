import { jsPDF } from "jspdf";
import type { FinanceData } from "@/lib/data/finance";

export function generateFinanceReport(data: FinanceData): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const margin = 20;
  const pageWidth = 210;
  const contentWidth = pageWidth - 2 * margin;
  let y = margin;

  // Helper: add text
  function addText(
    text: string,
    fontSize: number,
    opts?: { bold?: boolean; color?: [number, number, number] }
  ) {
    doc.setFontSize(fontSize);
    doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    if (opts?.color) {
      doc.setTextColor(...opts.color);
    } else {
      doc.setTextColor(0, 0, 0);
    }
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * (fontSize * 0.4) + 2;
  }

  // Helper: draw a horizontal line
  function drawLine() {
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4;
  }

  // --- Header ---
  addText("Finanzübersicht", 18, { bold: true });
  const today = new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  addText(`Stand: ${today}`, 10, { color: [120, 120, 120] });
  y += 4;

  // --- Summary ---
  doc.setFillColor(245, 245, 245);
  doc.roundedRect(margin, y, contentWidth, 28, 3, 3, "F");

  const summaryY = y + 8;
  const colWidth = contentWidth / 3;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(120, 120, 120);
  doc.text("Gesamtmiete/Monat", margin + colWidth * 0 + 8, summaryY);
  doc.text("Vermietete Einheiten", margin + colWidth * 1 + 8, summaryY);
  doc.text("Auslastung", margin + colWidth * 2 + 8, summaryY);

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(
    `${data.totalMonthlyRent.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`,
    margin + colWidth * 0 + 8,
    summaryY + 10
  );
  doc.text(
    `${data.totalOccupied} / ${data.totalUnits}`,
    margin + colWidth * 1 + 8,
    summaryY + 10
  );
  const occupancyRate = data.totalUnits > 0
    ? Math.round((data.totalOccupied / data.totalUnits) * 100)
    : 0;
  doc.text(
    `${occupancyRate}%`,
    margin + colWidth * 2 + 8,
    summaryY + 10
  );

  y += 36;

  // --- Properties Table ---
  addText("Immobilien", 13, { bold: true });
  y += 2;

  // Table header
  const col1 = margin;
  const col2 = margin + 85;
  const col3 = margin + 115;
  const col4 = margin + 140;

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(120, 120, 120);
  doc.text("Immobilie", col1, y);
  doc.text("Vermietet", col2, y);
  doc.text("Gesamt", col3, y);
  doc.text("Miete/Monat", col4, y);
  y += 4;
  drawLine();

  // Table rows
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);

  for (const p of data.properties) {
    // Page break check
    if (y > 265) {
      doc.addPage();
      y = margin;
    }

    doc.setFont("helvetica", "normal");
    doc.text(p.name.length > 35 ? p.name.substring(0, 35) + "…" : p.name, col1, y);
    doc.text(String(p.occupiedUnits), col2, y);
    doc.text(String(p.totalUnits), col3, y);
    doc.setFont("helvetica", "bold");
    doc.text(`${p.totalRent.toFixed(2)} €`, col4, y);
    y += 7;
  }

  // Total row
  drawLine();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Gesamt", col1, y);
  doc.text(String(data.totalOccupied), col2, y);
  doc.text(String(data.totalUnits), col3, y);
  doc.text(`${data.totalMonthlyRent.toFixed(2)} €`, col4, y);
  y += 12;

  // --- Vacancies ---
  if (data.vacancies.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = margin;
    }

    addText("Leerstand", 13, { bold: true });
    y += 2;

    const vCol1 = margin;
    const vCol2 = margin + 60;
    const vCol3 = margin + 110;
    const vCol4 = margin + 140;

    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(120, 120, 120);
    doc.text("Einheit", vCol1, y);
    doc.text("Immobilie", vCol2, y);
    doc.text("Monate leer", vCol3, y);
    doc.text("Entgangene Miete", vCol4, y);
    y += 4;
    drawLine();

    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);

    let totalLost = 0;
    for (const v of data.vacancies) {
      if (y > 265) {
        doc.addPage();
        y = margin;
      }
      doc.setFont("helvetica", "normal");
      doc.text(v.unitName, vCol1, y);
      doc.text(v.propertyName.length > 20 ? v.propertyName.substring(0, 20) + "…" : v.propertyName, vCol2, y);
      doc.text(String(v.monthsVacant), vCol3, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(180, 40, 40);
      doc.text(`${v.lostRevenue.toFixed(2)} €`, vCol4, y);
      doc.setTextColor(0, 0, 0);
      totalLost += v.lostRevenue;
      y += 7;
    }

    drawLine();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(180, 40, 40);
    doc.text("Gesamt entgangen", vCol1, y);
    doc.text(`${totalLost.toFixed(2)} €`, vCol4, y);
    doc.setTextColor(0, 0, 0);
  }

  // --- Footer ---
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
