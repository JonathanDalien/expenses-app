# Umschaltbare Sortierung der Ausgabenliste clientseitig

Die Phase-1-Spec legt die Sortierung nach Zahlungsdatum absteigend fest. Auf ausdrücklichen Wunsch lässt sich die Ausgabenliste im Web zwischen „Neueste zuerst“ (Standard) und „Höchster Betrag zuerst“ umschalten. Die Sortierung wirkt zusammen mit Kategoriefilter und Suche.

Bei gleichem Betrag gilt die Reihenfolge von „Neueste zuerst“: Zahlungsdatum, Erfassungszeitpunkt, Kennung, jeweils absteigend. „Neueste zuerst“ meint das jüngste Zahlungsdatum und nicht die zuletzt erfasste Ausgabe.

Die Auswahl ist wie Filter und Suche flüchtig: reiner Zustand der Seite, nicht in URL, `localStorage` oder `sessionStorage`. Nach einem Neuladen gilt wieder „Neueste zuerst“. Beim Speichern bleibt die Sortierung erhalten, während Kategoriefilter und Suche wie bisher zurückgesetzt werden. Beim Löschen bleiben Sortierung, Filter und Suche unverändert.

Die API bleibt unverändert, weil die ganze Liste schon geladen wird. Die Phase-1-Spec bleibt als historisches Dokument unverändert. Diese ADR folgt dem Muster von [ADR 0005](0005-bezeichnungssuche-ueber-der-ausgabenliste-clientseitig.md).

## Considered Options

- Serverseitige Sortierung über einen Query-Parameter an `GET /expenses`: verworfen, weil sie den API-Vertrag ändert und jedes Umschalten einen Request mit Lade- und Fehlerzustand bräuchte, obwohl alle Ausgaben im Web vorliegen.
- Dauerhafte Speicherung der Auswahl in URL oder Browser-Speicher: verworfen, weil Listenzustände im Projekt bewusst flüchtig sind und die Anforderung nur den Erhalt über Speichern und Löschen verlangt.

## Consequences

Bei sehr großen Datenmengen müsste die Sortierung zusammen mit der Suche auf den Server verlagert werden. Das wäre ein eigener Vertragswechsel.
