# Bezeichnungssuche über der Ausgabenliste clientseitig

Die Phase-1-Spec schließt Suche aus. Auf ausdrücklichen Wunsch und mit menschlicher Freigabe filtert ein Suchfeld „Ausgaben durchsuchen“ die geladenen Ausgaben im Web nach ihrer Bezeichnung, zusammen mit dem Kategoriefilter und mit derselben Vergleichsregel wie die Kategoriesuche aus [ADR 0004](0004-kategorie-auswahl-als-durchsuchbare-combobox.md): Leerzeichen am Rand werden entfernt, Akzente und Groß- und Kleinschreibung werden normalisiert, und eine Ausgabe trifft, wenn die Anfrage irgendwo in ihrer Bezeichnung vorkommt. Die Vergleichsregel wird im Modul `expenses` geteilt und nicht kopiert.

Die API bleibt unverändert, weil die ganze Liste schon geladen wird und eine serverseitige Suche einen Vertragswechsel bräuchte. Die Phase-1-Spec bleibt als historisches Dokument unverändert; diese ADR hält die Abweichung fest.

## Considered Options

- Serverseitige Suche über einen neuen Query-Parameter: verworfen, weil sie API-Vertrag und Persistenz ändern würde, ohne dass die bereits vollständig geladene Liste das verlangt.
- Eigene, von der Kategoriesuche abweichende Vergleichsregel: verworfen, weil sich beide Suchfelder gleich verhalten sollen.
- Änderung der Phase-1-Spec: verworfen, weil sie als historisches Dokument unverändert bleibt.

## Consequences

Die Suche wirkt nur auf bereits geladene Ausgaben und wird nicht über ein Neuladen hinaus gespeichert. Die Abweichung von der Phase-1-Abgrenzung „Suche, Filter“ ist bewusst und braucht die menschliche Freigabe dieser ADR. Ein Playwright-Test für den Suchablauf entfällt; die Prüfung erfolgt in Vitest.
