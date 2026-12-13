# Kategorie ist fachliche Pflicht, aber in der Datenbank nullable

Neue Ausgaben müssen eine Kategorie aus der festen Liste haben. Die Spalte expenses.category_id bleibt trotzdem nullable, und die Pflicht prüft der Service. Ausgaben aus der Zeit vor den Kategorien lassen sich nicht bearbeiten. Eine Migration hätte ihnen deshalb eine Kategorie zuordnen müssen, die sich nie mehr korrigieren ließe, und dabei gespeicherte Daten verändert. Deshalb bleiben sie dauerhaft „Ohne Kategorie“ (category: null).

## Considered Options

- Alle bestehenden Ausgaben der Kategorie „Sonstiges“ zuordnen und NOT NULL setzen: verworfen, weil die Migration gespeicherte Daten verändert und eine Zuordnung erfindet.
- Kategorie generell optional: verworfen, weil dann auch neue Ausgaben dauerhaft ohne Kategorie entstehen könnten.

## Consequences

Ein NOT NULL lässt sich erst setzen, wenn es Bearbeiten gibt oder die Altdaten bewusst nachgepflegt wurden.
