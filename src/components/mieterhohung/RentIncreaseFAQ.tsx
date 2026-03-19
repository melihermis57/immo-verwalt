"use client";

import { useState } from "react";
import { ChevronDown, BookOpen } from "lucide-react";

type FAQItem = {
  question: string;
  answer: string;
};

const faqItems: FAQItem[] = [
  {
    question: "Wie oft darf ich die Miete erhöhen?",
    answer:
      "Zwischen zwei Mieterhöhungen müssen mindestens 15 Monate liegen (§ 558 Abs. 1 BGB). Die Miete muss seit mindestens 15 Monaten unverändert sein, bevor ein neues Erhöhungsverlangen gestellt werden kann.",
  },
  {
    question: "Wie viel darf ich erhöhen?",
    answer:
      "Die Miete darf innerhalb von 3 Jahren um maximal 20% steigen — die sogenannte Kappungsgrenze (§ 558 Abs. 3 BGB). In Gebieten mit angespanntem Wohnungsmarkt gilt sogar nur 15%. Zusätzlich darf die neue Miete die ortsübliche Vergleichsmiete nicht übersteigen (§ 558 Abs. 1 BGB). Den Mietspiegel erhalten Sie bei Ihrer Gemeinde.",
  },
  {
    question: "Was muss im Schreiben stehen?",
    answer:
      "Das Erhöhungsverlangen muss in Textform erfolgen — also als Brief oder E-Mail (§ 558a BGB). Es muss begründet werden, z.B. durch Verweis auf den Mietspiegel, ein Sachverständigengutachten oder drei Vergleichswohnungen. Ohne Begründung ist das Erhöhungsverlangen unwirksam.",
  },
  {
    question: "Wann wird die Erhöhung wirksam?",
    answer:
      "Der Mieter hat bis zum Ende des übernächsten Monats nach Zugang des Schreibens Zeit zur Zustimmung (§ 558b BGB). Die neue Miete gilt dann ab dem Folgemonat. Beispiel: Schreiben geht im März zu → Zustimmungsfrist bis Ende Mai → neue Miete ab 1. Juni.",
  },
  {
    question: "Was tun wenn der Mieter nicht zustimmt?",
    answer:
      "Wenn der Mieter nicht zustimmt, haben Sie 3 Monate nach Ablauf der Überlegungsfrist Zeit, beim Amtsgericht auf Zustimmung zu klagen (§ 558b Abs. 2 BGB). Nach Ablauf dieser Frist verfällt das Erhöhungsverlangen und Sie müssen ein neues stellen.",
  },
  {
    question: "Was ist eine Modernisierungsumlage?",
    answer:
      "Nach einer Modernisierung dürfen jährlich bis zu 8% der Modernisierungskosten auf die Miete umgelegt werden (§ 559 BGB). Die Kappungsgrenze gilt hier nicht. Wichtig: Erhaltene Fördermittel müssen von den Kosten abgezogen werden (§ 559a BGB). Der Mieter kann bei finanzieller Härte widersprechen (§ 559 Abs. 4 BGB). Die Modernisierung muss 3 Monate vorher angekündigt werden.",
  },
];

export function RentIncreaseFAQ() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [openQuestionIndex, setOpenQuestionIndex] = useState<number | null>(null);

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
      >
        <BookOpen className="h-5 w-5 text-primary flex-shrink-0" />
        <span className="text-base font-semibold">
          Rechtliche Hinweise zur Mieterhöhung
        </span>
        <ChevronDown
          className={`ml-auto h-5 w-5 text-muted-foreground transition-transform ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {isExpanded && (
        <div className="border-t border-border">
          {faqItems.map((item, index) => (
            <div key={index} className="border-b border-border last:border-b-0">
              <button
                type="button"
                className="flex w-full min-h-[48px] items-center justify-between px-4 py-3 text-left"
                onClick={() =>
                  setOpenQuestionIndex(openQuestionIndex === index ? null : index)
                }
                aria-expanded={openQuestionIndex === index}
              >
                <span className="text-base font-medium pr-4">
                  {item.question}
                </span>
                <ChevronDown
                  className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${
                    openQuestionIndex === index ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openQuestionIndex === index && (
                <div className="px-4 pb-4">
                  <p className="text-base text-muted-foreground leading-relaxed">
                    {item.answer}
                  </p>
                </div>
              )}
            </div>
          ))}

          <div className="px-4 py-3 bg-muted/50">
            <p className="text-sm text-muted-foreground italic">
              Diese Informationen dienen als Orientierung. Für
              rechtsverbindliche Auskünfte wenden Sie sich an einen Fachanwalt
              für Mietrecht.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
