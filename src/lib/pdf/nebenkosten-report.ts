import jsPDF from "jspdf";
import type { NebenkostenResult } from "@/lib/data/nebenkosten";

export function generateNebenkostenReport(result: NebenkostenResult): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - 2 * margin;
  let y = margin;

  function addPageIfNeeded(neededHeight: number) {
    if (y + neededHeight > 270) {
      doc.addPage();
      y = margin;
    }
  }

  // === HEADER ===
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("Nebenkostenabrechnung", margin, y);
  y += 8;

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Abrechnungszeitraum: 01.01.${result.year} \u2013 31.12.${result.year}`, margin, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.text(result.property.name, margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.text(`${result.property.street}, ${result.property.city}`, margin, y);
  y += 5;
  doc.text(`Gesamtwohnfl\u00e4che: ${result.totalPropertyArea.toLocaleString("de-DE")} m\u00b2`, margin, y);
  y += 10;

  // === COST OVERVIEW ===
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("Gesamtkosten (umlagefahig)", margin, y);
  y += 7;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  doc.setFillColor(240, 240, 245);
  doc.rect(margin, y - 4, contentWidth, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.text("Kostenart", margin + 2, y);
  doc.text("Betrag", margin + contentWidth - 2, y, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  for (const cat of result.costsByCategory) {
    addPageIfNeeded(6);
    doc.text(cat.label, margin + 2, y);
    doc.text(`${cat.total.toLocaleString("de-DE", { minimumFractionDigits: 2 })} \u20ac`, margin + contentWidth - 2, y, { align: "right" });
    y += 5;
  }

  y += 2;
  doc.setDrawColor(0);
  doc.line(margin, y, margin + contentWidth, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.text("Gesamt", margin + 2, y);
  doc.text(
    `${result.totalRecoverableCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} \u20ac`,
    margin + contentWidth - 2, y, { align: "right" }
  );
  y += 10;

  // === PER-TENANT SECTIONS ===
  for (const share of result.tenantShares) {
    addPageIfNeeded(60);

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(
      `Abrechnung f\u00fcr ${share.tenant.firstName} ${share.tenant.lastName}`,
      margin, y
    );
    y += 6;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Einheit: ${share.unit.name} (${share.unit.areaSqm} m\u00b2)`, margin, y);
    y += 5;

    const moveOutText = share.moveOut
      ? new Date(share.moveOut).toLocaleDateString("de-DE")
      : "laufend";
    doc.text(
      `Zeitraum: ${new Date(share.moveIn).toLocaleDateString("de-DE")} \u2013 ${moveOutText}`,
      margin, y
    );
    y += 5;
    doc.text(
      `Nutzungstage: ${share.occupancyDays} von ${share.totalDays} Tagen | Fl\u00e4chenanteil: ${share.areaShare}%`,
      margin, y
    );
    y += 7;

    doc.setFillColor(240, 240, 245);
    doc.rect(margin, y - 4, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.text("Kostenart", margin + 2, y);
    doc.text("Anteil", margin + contentWidth - 2, y, { align: "right" });
    y += 6;

    doc.setFont("helvetica", "normal");
    for (const cat of share.perCategory) {
      if (cat.amount === 0) continue;
      addPageIfNeeded(6);
      doc.text(cat.label, margin + 2, y);
      doc.text(
        `${cat.amount.toLocaleString("de-DE", { minimumFractionDigits: 2 })} \u20ac`,
        margin + contentWidth - 2, y, { align: "right" }
      );
      y += 5;
    }

    y += 2;
    doc.line(margin, y, margin + contentWidth, y);
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Gesamtanteil", margin + 2, y);
    doc.text(
      `${share.allocatedCosts.toLocaleString("de-DE", { minimumFractionDigits: 2 })} \u20ac`,
      margin + contentWidth - 2, y, { align: "right" }
    );
    y += 12;
  }

  // === FOOTER ===
  addPageIfNeeded(20);
  y += 5;
  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(120);
  doc.text("Erstellt gem\u00e4\u00df \u00a7 556 BGB / Betriebskostenverordnung (BetrKV)", margin, y);
  y += 4;
  doc.text(
    `Erstellt am ${new Date().toLocaleDateString("de-DE")} mit ImmoVerwalt`,
    margin, y
  );

  return doc;
}
