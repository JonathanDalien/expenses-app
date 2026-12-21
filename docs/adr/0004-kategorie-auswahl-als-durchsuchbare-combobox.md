# Kategorie-Auswahl als durchsuchbare Combobox statt nativem select

Der Kategoriefilter über der Ausgabenliste und die Kategorie im Formular nutzen eine shadcn-Combobox aus Popover (`@radix-ui/react-popover`) und Command (`cmdk`) mit Suchfeld „Kategorie suchen“. Die Bausteine `popover.tsx` und `command.tsx` liegen unter `web/src/shared/ui`. Nutzer wünschen eine eigene Optik, die sich in die shadcn-Oberfläche einfügt, und eine Suche statt des Browser-Dropdowns. Dafür werden geänderte Rollen (`combobox`, `option`) und angepasste Testabfragen in Kauf genommen. Diese ADR ersetzt die Kategorie-Aussage aus [ADR 0003](0003-shadcn-mit-tailwind-als-styling-grundlage.md).

Die Suche nutzt einen eigenen Teiltrefferfilter, der Groß- und Kleinschreibung sowie Umlaute und Akzente normalisiert („mobilitat“ findet „Mobilität“). Der unscharfe Standardfilter von cmdk wird nicht verwendet, damit die Treffer deutsch alphabetisch und vorhersehbar sortiert bleiben. Die Sonderoptionen „Alle Kategorien“ und „Ohne Kategorie“ im Filter bleiben unabhängig vom Suchbegriff sichtbar. Im Formular ist „Bitte wählen“ nur Platzhalter, und die Pflichtprüfung aus ADR 0002 bleibt unverändert.

## Considered Options

- Natives `<select>` im Input-Stil (bisher in ADR 0003): verworfen, weil die aufgeklappte Liste Browser-Standard bleibt und keine Suche bietet.
- Radix-Select: verworfen, weil es keine Suche bietet.

## Consequences

Neue Abhängigkeiten sind `@radix-ui/react-popover` und `cmdk`. Vitest-Tests brauchen unter jsdom Polyfills (`ResizeObserver`, `scrollIntoView`). Die Phase-1-Spec nennt Suche als außerhalb der Phase. Die Erweiterung ist bewusst und braucht die menschliche Freigabe dieser ADR.
