# Entwicklungsregeln

## Verbindlich

- Verwende die Begriffe aus dem [Glossar](GLOSSARY.md). Benenne Python-Module und Funktionen in `snake_case`, React-Komponenten in `PascalCase` und TypeScript-Funktionen in `camelCase`. Bewahre Vertragsnamen wie `amount_cents` an der HTTP-Grenze.
- Lies bei neuen Features und Änderungen an Imports, Datenflüssen oder Zuständigkeiten [ARCHITECTURE.md](ARCHITECTURE.md). Lege fachlichen Code im zuständigen Modul ab und verwende bei Zugriffen von außen dessen öffentliche Schnittstelle. Platziere modulübergreifende technische Hilfen in der jeweiligen Infrastrukturschicht.
- Bewahre bei Refactorings Endpunkte, Antwortkörper, Fehlerdetails und gespeicherte Daten. Plane fachliche Vertragsänderungen ausdrücklich. Ergänze Schemaänderungen als neue versionierte SQL-Migration.
- Prüfe Eingaben am API-Einstieg mit den fachlichen Regeln aus dem Service. Halte Transaktionen im Service, SQL im Repository und die Übersetzung fachlicher Fehler im Router. Zeige im Web Lade-, Erfolgs- und Fehlerzustände an der Stelle, an der der Nutzer handeln kann.
- Binde SQL-Werte als Parameter. Lade Konfiguration und Zugangsdaten aus der Umgebung und beschränke die Veröffentlichung durch das lokale Compose-Setup auf Loopback.
- Prüfe HTTP- und Persistenzverhalten gegen PostgreSQL, sichtbare React-Zustände in Vitest und den vollständigen Nutzerablauf in Playwright. Verwende für Tests mit Datenbankzugriff ein isoliertes Testprojekt.
- Führe vor Abschluss alle [Qualitätsprüfungen](README.md#qualitätsprüfungen) der betroffenen Anwendung aus. Prüfe bei Änderungen am Zusammenspiel beider Anwendungen zusätzlich den Compose-Start und den Browsertest. Berichte die ausgeführten Befehle, Ergebnisse und offenen Einschränkungen.

## Empfohlen

- Halte Änderungen klein, fachlich zusammenhängend und lesbar. Verwende vorhandene Typen, Module und Schnittstellen, wenn sie die neue Aufgabe abdecken.
- Reproduziere Fehler zuerst an der passenden öffentlichen Schnittstelle. Steuere HTTP-Antworten in UI-Tests gezielt, damit sich Reihenfolgen und Fehler ohne Wartezeiten prüfen lassen.

## Verboten

- Umgehung von Schichten, Imports fremder Modul-Interna und Abhängigkeitszyklen.
- Geschäftslogik im Router, SQL in Transportcode oder direkter HTTP-Zugriff aus UI-Komponenten.
- Umformatieren bereits angewandter SQL-Migrationen, verändernde Tests gegen Arbeitsdaten und Zugangsdaten im Repository oder in Antworten und Logs.
