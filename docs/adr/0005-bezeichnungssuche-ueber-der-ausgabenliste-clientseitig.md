# Bezeichnungssuche über der Ausgabenliste clientseitig

Die Phase-1-Spec schließt Suche aus. Auf ausdrücklichen Wunsch und mit menschlicher Freigabe filtert ein Suchfeld die geladenen Ausgaben im Web nach ihrer Bezeichnung, zusammen mit dem Kategoriefilter und mit derselben Vergleichsregel wie die Kategoriesuche. Die Vergleichsregel (Leerzeichen am Rand entfernt, ohne Akzente, ohne Groß- und Kleinschreibung, Treffer bei Vorkommen irgendwo in der Bezeichnung) liegt im Modul `expenses` und wird geteilt, nicht kopiert.

Die API bleibt unverändert, weil die ganze Liste schon geladen wird und eine serverseitige Suche einen Vertragswechsel bräuchte. Die Phase-1-Spec bleibt als historisches Dokument unverändert. Diese ADR folgt dem Muster von [ADR 0004](0004-kategorie-auswahl-als-durchsuchbare-combobox.md).

## Considered Options

- Serverseitige Suche über einen neuen Query-Parameter: verworfen, weil sie API-Vertrag und Schema berührt, obwohl alle Ausgaben bereits im Web vorliegen.
- Eigene, vom Kategoriefilter abweichende Vergleichsregel: verworfen, weil sich beide Suchfelder gleich verhalten sollen.

## Consequences

Die Abweichung von der Phase-1-Abgrenzung „Suche, Filter“ ist bewusst und durch die menschliche Freigabe dieser ADR gedeckt. Bei sehr großen Datenmengen müsste die Suche auf den Server verlagert werden. Das wäre ein eigener Vertragswechsel.
