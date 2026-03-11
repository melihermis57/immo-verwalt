# One-pager: ImmoVerwalt – Immobilienverwaltungssoftware für Senioren

## 1. TL;DR
ImmoVerwalt ist eine benutzerfreundliche Immobilienverwaltungssoftware, die speziell für ältere Immobilieneigentümer entwickelt wurde. Die Software automatisiert Mieterhöhungen, verwaltet wichtige Verträge zentral und bietet eine klare Übersicht über alle Immobilienangelegenheiten – ohne technisches oder finanzielles Fachwissen vorauszusetzen.

## 2. Goals
### Business Goals
* Marktführerschaft im Segment der seniorengerechten Immobilienverwaltungssoftware erreichen
* Reduzierung von Verwaltungsfehlern und verpassten Fristen bei privaten Vermietern um 80%
* Aufbau einer loyalen Nutzerbasis mit geringer Abwanderungsrate durch hohe Benutzerfreundlichkeit
* Skalierbare SaaS-Lösung mit wiederkehrenden Einnahmen etablieren

### User Goals
* Alle wichtigen Immobiliendokumente und Verträge an einem Ort sicher aufbewahren
* Automatische Erinnerungen an Mieterhöhungen und Vertragsverlängerungen erhalten
* Übersichtliche Darstellung aller Einnahmen und Ausgaben ohne komplizierte Finanzberichte
* Selbstständige Verwaltung ohne technische Hürden oder externe Hilfe

### Non-Goals
* Keine umfassende Buchhaltungssoftware mit Bilanzierung
* Keine Plattform für professionelle Hausverwaltungen mit Hunderten von Objekten
* Keine Integration von Smart-Home-Technologien oder IoT-Geräten
* Kein Marktplatz für Handwerkerdienstleistungen (erste Version)

## 3. User stories

**Persona: Renate, 72 Jahre, Vermieterin von 3 Wohnungen**
* Als Vermieterin möchte ich auf einen Blick sehen können, wann die letzte Mieterhöhung war, damit ich keine gesetzlichen Fristen verpasse
* Als ältere Person möchte ich große Schriftarten und klare Symbole sehen, damit ich die Software ohne Brille bedienen kann
* Als technisch unerfahrene Nutzerin möchte ich eine Schritt-für-Schritt-Anleitung, damit ich Dokumente problemlos hochladen kann

**Persona: Werner, 68 Jahre, Eigentümer von 2 Mehrfamilienhäusern**
* Als Vermieter möchte ich automatische Erinnerungen an ablaufende Verträge erhalten, damit ich rechtzeitig reagieren kann
* Als Person ohne Finanzwissen möchte ich einfache Zusammenfassungen meiner Mieteinnahmen sehen, damit ich meine Finanzen verstehe
* Als Senior möchte ich wichtige Dokumente schnell per E-Mail teilen können, damit ich sie meinen Kindern oder Steuerberatern schicken kann

## 4. Functional requirements

### Must-Have (Phase 1)
* Dashboard mit Übersicht aller Immobilien, Mieter und anstehenden Terminen
* Automatische Berechnung und Erinnerung für gesetzeskonforme Mieterhöhungen
* Zentrale Dokumentenverwaltung mit einfachem Upload-Prozess (Drag & Drop + klassischer Upload)
* Kalenderansicht mit allen wichtigen Fristen (Vertragsverlängerungen, Kündigungsfristen, Wartungstermine)
* Große, gut lesbare Schrift mit anpassbarer Textgröße
* Einfache Suchfunktion für alle Dokumente und Mieter

### Should-Have (Phase 2)
* Automatische Erstellung von Mieterhöhungsschreiben als PDF
* Einnahmen-Ausgaben-Übersicht mit visuellen Diagrammen
* E-Mail-Benachrichtigungen für wichtige Termine (7, 30, 90 Tage vorher)
* Vorlagen für häufige Dokumente (Mietvertrag, Nebenkostenabrechnung)
* Export-Funktion für Steuerberater (CSV, PDF)
* Telefonischer Support zu Geschäftszeiten

### Could-Have (Phase 3)
* Mobile App für iOS und Android mit reduzierten Funktionen
* Integration mit gängigen Scan-Apps für Dokumentenerfassung
* Automatische Backup-Funktion in die Cloud
* Mehrsprachigkeit (Türkisch, Russisch für Familienangehörige)
* Video-Tutorials innerhalb der Anwendung

## 5. User experience

### Hauptnutzer-Journey: Dokument hochladen und wiederfinden
* Nutzer meldet sich mit einfachem Login an (große Buttons, klare Beschriftung)
* Dashboard zeigt sofort wichtigste Informationen: "3 Termine in den nächsten 30 Tagen"
* Nutzer klickt auf "Dokument hinzufügen" (prominent platziert, große Schaltfläche)
* System bietet zwei Optionen: Datei auswählen ODER Drag & Drop mit deutlicher visueller Anleitung
* Nach Upload fragt System in einfacher Sprache: "Welcher Mieter?", "Welche Art von Dokument?"
* Dokument wird automatisch kategorisiert und ist über Mieterübersicht sowie Suchfunktion auffindbar

### Hauptnutzer-Journey: Mieterhöhung durchführen
* System sendet 90 Tage vor möglicher Mieterhöhung eine E-Mail-Erinnerung
* Nutzer sieht auf Dashboard deutlichen Hinweis: "Mieterhöhung für Wohnung Musterstraße 5 möglich"
* Klick führt zu vorausgefülltem Formular mit gesetzlich korrektem Erhöhungsbetrag
* System erklärt in einfacher Sprache: "Basierend auf Mietspiegel können Sie die Miete um 87€ erhöhen"
* Ein Klick generiert rechtssicheres Mieterhöhungsschreiben als PDF zum Download oder direkten Versand

### Edge Cases
* Erste Nutzung: Interaktives Onboarding mit maximal 3 Schritten, überspringbar
* Fehlende Internetverbindung: Klare Fehlermeldung "Bitte Internetverbindung prüfen" mit Symbol
* Falsches Dateiformat: Freundliche Nachricht "Dieses Format wird nicht unterstützt. Bitte PDF, JPG oder PNG verwenden"
* Überfüllter Speicher: Rechtzeitige Warnung mit einfacher Upgrade-Option

### UI-Prinzipien
* Mindestschriftgröße 16pt, empfohlen 18-20pt
* Hoher Kontrast (WCAG AAA Standard)
* Maximal 3 Hauptaktionen pro Bildschirm
* Durchgängige Farbkodierung (Grün = OK, Gelb = Achtung, Rot = Dringend)
* Keine Fachbegriffe ohne Erklärung (Tooltip bei Hover)

## 6. Narrative

Es ist Montagmorgen, 9 Uhr. Renate sitzt mit ihrer Tasse Kaffee am Küchentisch und öffnet ihren Laptop. Eine E-Mail von ImmoVerwalt erinnert sie: "In 30 Tagen läuft der Mietvertrag von Herrn Müller aus."

Sie öffnet die Software und sieht sofort auf dem übersichtlichen Dashboard alle drei ihrer Wohnungen. Grüne Häkchen zeigen, dass bei zwei Wohnungen alles in Ordnung ist. Bei der dritten Wohnung leuchtet ein gelber Punkt – der Hinweis auf den auslaufenden Vertrag.

Mit einem Klick öffnet sie die Details zu Herrn Müller. Alle wichtigen Informationen sind da: Wann er eingezogen ist, die aktuelle Miete, alle Verträge ordentlich abgelegt. Sie erinnert sich, dass sie vor zwei Wochen einen Brief vom Energieversorger bekommen hat. Sie zieht die gescannte PDF-Datei einfach auf das geöffnete Fenster – schon ist sie gespeichert und mit Herrn Müller verknüpft.

Jetzt zum Vertrag. ImmoVerwalt zeigt ihr in einfachen Worten: "Der Vertrag läuft automatisch weiter, wenn Sie nichts tun. Möchten Sie die Miete anpassen?" Das klingt gut. Sie klickt auf "Mieterhöhung prüfen" und die Software zeigt ihr: "Basierend auf dem lokalen Mietspiegel können Sie die Miete um 85€ erhöhen. Das wäre rechtlich zulässig."

Renate möchte es nicht übertreiben und gibt stattdessen 60€ ein. Ein Klick auf "Brief erstellen" – und schon kann sie ein fertiges, rechtssicheres Schreiben herunterladen. Sie druckt es aus, steckt es in einen Umschlag, fertig. Das Ganze hat keine zehn Minuten gedauert.

Später am Nachmittag ruft ihr Sohn an und fragt nach den Mieteinnahmen für die Steuererklärung. Kein Problem. Renate öffnet ImmoVerwalt, klickt auf "Übersicht 2024" und sieht eine klare Zusammenfassung: Einnahmen, Ausgaben, alles schön aufgelistet. Sie klickt auf "An Steuerberater senden", gibt die E-Mail-Adresse ein – erledigt.

Früher hätte Renate Stunden mit Ordnern, Taschenrechner und der Angst verbracht, etwas zu vergessen. Jetzt verwaltet sie ihre Immobilien entspannt und selbstständig. Genau dafür wurde ImmoVerwalt gemacht.

## 7. Success metrics

### Nutzungsmetriken
* Wöchentliche aktive Nutzer (WAU): Ziel 70% der registrierten Nutzer nach 3 Monaten
* Durchschnittliche Sitzungsdauer: 8-12 Minuten (zeigt fokussierte, erfolgreiche Nutzung)
* Anzahl hochgeladener Dokumente pro Nutzer: Durchschnittlich 15+ im ersten Monat

### Zufriedenheitsmetriken
* Net Promoter Score (NPS): Mindestens 50 innerhalb der ersten 6 Monate
* Abbruchrate im Onboarding: Unter 15%
* Support-Tickets pro 100 Nutzer: Weniger als 5 pro Monat (zeigt gute Benutzerfreundlichkeit)

### Geschäftsmetriken
* Monatliche Abwanderungsrate (Churn): Unter 5%
* Conversion von Trial zu Bezahlkunden: Mindestens 30%
* Anzahl automatisch versandter Mieterhöhungserinnerungen: Tracking als Kernnützlichkeitsindikator

### Fehlerreduktionsmetriken
* Anteil der Nutzer, die keine Mieterhöhungsfrist verpassen: 95%+
* Dokumentenauffindbarkeit: 90% der Nutzer finden ein Dokument in unter 30 Sekunden

## 8. Milestones & sequencing

### Phase 1: MVP (Monate 1-3)
* **Woche 1-4:** User Research mit 15-20 Senioren, Konkurrenzanalyse, technische Architektur
* **Woche 5-10:** Entwicklung Kernsystem (Dashboard, Dokumentenverwaltung, Mieterhöhungsrechner)
* **Woche 11-12:** Usability-Tests mit Zielgruppe, Iterationen basierend auf Feedback
* **Woche 13:** Closed Beta mit 50 Nutzern
* **Deliverable:** Funktionierendes MVP mit Kern-Features, einsatzbereit für Early Adopters

### Phase 2: Erweiterung & Optimierung (Monate 4-6)
* Automatisierte Dokumentenerstellung (Mieterhöhungsschreiben)
* E-Mail-Benachrichtigungssystem
* Einnahmen-Ausgaben-Übersicht mit Visualisierungen
* Integration Telefon-Support
* **Deliverable:** Feature-Complete Version 1.0, Launch-bereit

### Phase 3: Skalierung (Monate 7-12)
* Mobile App-Entwicklung (iOS & Android)
* Erweiterte Integrationen (Scan-Apps, Cloud-Backup)
* Marketing-Kampagne (Seniorenverbände, lokale Zeitungen)
* Partnerschaften mit Steuerberatern
* **Deliverable:** Etabliertes Produkt mit wachsender Nutzerbasis, positiver Unit Economics

### Team (Klein & agil)
* 1 Product Manager (teilzeit)
* 2 Full-Stack Entwickler
* 1 UX/UI Designer mit Accessibility-Erfahrung
* 1 Customer Success / Support (ab Phase 2)
* Externe Rechtsberatung für Mietrecht (beratend) 