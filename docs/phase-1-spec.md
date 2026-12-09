# Phase 1: Persönliche Ausgabenverwaltung

Veröffentlicht als [GitHub Issue #1](https://github.com/JonathanDalien/expenses-app/issues/1).

## Problem Statement

Ich möchte persönliche Ausgaben einfach lokal erfassen und wiederfinden. Zugleich brauche ich ein kleines, tatsächlich lauffähiges Beispielprojekt, an dem ich eine Software Factory schrittweise aufbauen kann. Eine vollständige Agentenautomatisierung zu Beginn würde den Umfang unnötig vergrößern.

## Solution

Eine lokale Anwendung für eine Person erlaubt das Anlegen, Anzeigen und bestätigte dauerhafte Löschen von Ausgaben. React und TypeScript bilden die Oberfläche, FastAPI stellt eine kleine REST-API bereit, PostgreSQL speichert die Einträge. Docker Compose startet den gesamten lokalen Stack. GitHub Issues halten Aufgaben fest; Claude Code wird dafür manuell beauftragt. GitHub Actions prüft Pull Requests mit Pytest, Vitest, Playwright und TypeScript, bevor ein Mensch sie zusammenführt.

## User Stories

1. Als Nutzer möchte ich die Anwendung lokal starten, damit ich meine Ausgaben ohne Deployment verwalten kann.
2. Als Nutzer möchte ich eine Ausgabe mit Bezeichnung erfassen, damit ich später ihren Zweck erkenne.
3. Als Nutzer möchte ich einen positiven Euro-Betrag mit Cent eingeben, damit die Zahlung genau erfasst wird.
4. Als Nutzer möchte ich das tatsächliche Zahlungsdatum eingeben, damit auch später erfasste Belege korrekt eingeordnet werden.
5. Als Nutzer möchte ich eine Ausgabe von einem vergangenen Tag erfassen, damit ich alte Belege nachtragen kann.
6. Als Nutzer möchte ich bei einem zukünftigen Zahlungsdatum eine verständliche Fehlermeldung sehen, damit keine noch nicht erfolgte Zahlung als Ausgabe gespeichert wird.
7. Als Nutzer möchte ich bei einem leeren Namen oder nicht positiven Betrag eine verständliche Fehlermeldung sehen, damit ungültige Einträge nicht gespeichert werden.
8. Als Nutzer möchte ich nach dem Anlegen die neue Ausgabe in der Liste sehen, damit ich die Erfassung kontrollieren kann.
9. Als Nutzer möchte ich alle Ausgaben mit Bezeichnung, Betrag und Zahlungsdatum sehen, damit ich meine Zahlungen überblicke.
10. Als Nutzer möchte ich die Ausgaben vom neuesten zum ältesten Zahlungsdatum sehen, damit aktuelle Zahlungen oben stehen.
11. Als Nutzer möchte ich bei gleichem Zahlungsdatum eine stabile Reihenfolge sehen, damit die Liste beim Neuladen nicht springt.
12. Als Nutzer möchte ich einen verständlichen Leerzustand sehen, damit eine leere Liste nicht wie ein Ladefehler wirkt.
13. Als Nutzer möchte ich meine Ausgaben nach einem Browser- oder Container-Neustart wiederfinden, damit sie dauerhaft gespeichert sind.
14. Als Nutzer möchte ich vor dem Löschen einer Ausgabe eine Bestätigung sehen, damit ich einen versehentlichen Klick abbrechen kann.
15. Als Nutzer möchte ich das Löschen abbrechen können, damit die Ausgabe erhalten bleibt.
16. Als Nutzer möchte ich eine bestätigte Löschung dauerhaft aus der Liste entfernen, damit fehlerhafte Einträge nicht bestehen bleiben.
17. Als Nutzer möchte ich bei einem fehlgeschlagenen Laden, Speichern oder Löschen eine verständliche Rückmeldung sehen, damit ich weiß, ob meine Aktion erfolgreich war.
18. Als Entwickler möchte ich Frontend, API und Datenbank mit einem Compose-Befehl starten, damit ich den gesamten Ablauf lokal prüfen kann.
19. Als Entwickler möchte ich versionierte Datenbankänderungen, damit ein frischer Start und spätere Änderungen reproduzierbar sind.
20. Als Projektverantwortlicher möchte ich Arbeiten in GitHub Issues mit Akzeptanzkriterien festhalten, damit Claude Code einen klaren manuellen Auftrag erhält.
21. Als Projektverantwortlicher möchte ich jede Änderung in einem Pull Request mit automatischen Prüfungen sehen, damit ich sie vor dem Merge nachvollziehen kann.
22. Als Projektverantwortlicher möchte ich Pull Requests selbst prüfen, damit die erste Factory-Stufe unter menschlicher Kontrolle bleibt.

## Implementation Decisions

- Ein privates GitHub-Repository enthält Frontend, Backend, lokale Infrastruktur, Tests und Projektanweisungen. Frontend und Backend bleiben getrennte Bereiche desselben Repositories.
- Die Anwendung ist lokal und für genau eine Person gedacht. Es gibt keine Anmeldung und kein öffentliches Deployment.
- Der Browser spricht über einen lokalen Proxy mit der FastAPI-REST-API. Die API greift direkt auf PostgreSQL zu; Warteschlangen, Ereignisbus und weitere Dienste sind nicht nötig.
- Docker Compose startet Frontend, API und Datenbank zusammen. Die Datenbank hat ein persistentes lokales Volume; ausstehende Schema-Migrationen laufen vor dem API-Start. Nur Web und API sind an `localhost` gebunden.
- Eine Ausgabe hat eine serverseitig erzeugte Kennung, eine nicht leere getrimmte Bezeichnung, einen positiven Betrag als ganze Euro-Cent-Zahl, ein Zahlungsdatum und einen internen Erfassungszeitpunkt. Für Geld werden keine Gleitkommazahlen verwendet.
- Das Zahlungsdatum ist der tatsächliche Tag der Zahlung und darf nicht in der Zukunft liegen. Für die Tagesgrenze nutzt die API eine konfigurierte lokale Zeitzone mit `Europe/Berlin` als Startwert.
- Die API bietet `GET /api/expenses` für alle Ausgaben, `POST /api/expenses` für die Anlage und `DELETE /api/expenses/{id}` für die dauerhafte Löschung. Die Anlage liefert den angelegten Eintrag, die Löschung bei Erfolg eine leere Antwort; unbekannte Kennungen und ungültige Eingaben werden als passende HTTP-Fehler gemeldet.
- Die Liste ist nach Zahlungsdatum absteigend sortiert. Erfassungszeitpunkt und Kennung lösen Gleichstände stabil auf.
- Die Oberfläche besteht aus einer Seite mit Formular, Liste, Leerzustand, Lade- und Fehlerzuständen sowie einer Bestätigung vor dem Löschen. Beträge werden im deutschen Euro-Format eingegeben und angezeigt.
- GitHub Issues sind die Aufgabenquelle. Claude Code bearbeitet ein Issue nur nach manuellem Auftrag in einem Branch und Pull Request. GitHub Actions führt deterministische Prüfungen aus; ein Mensch prüft vor dem Merge. Kein GitHub-Ereignis startet in dieser Phase einen Agentenlauf.

## Testing Decisions

- Gute Tests prüfen beobachtbares Verhalten und fachliche Regeln, nicht interne Funktionsaufrufe oder die konkrete Komponenten- und Datenbankstruktur. Die höchste Testgrenze ist der vollständige Ablauf im Browser.
- Playwright prüft den vollständigen Ablauf gegen die laufende Anwendung und PostgreSQL: anlegen, neu laden, wiederfinden, Löschung abbrechen, Löschung bestätigen und nach erneutem Laden das Fehlen prüfen.
- Pytest prüft die HTTP-API gegen eine echte PostgreSQL-Testdatenbank: gültige und ungültige Anlage, Sortierung, dauerhafte Speicherung, Löschung und unbekannte Kennung.
- Vitest prüft von außen sichtbares Frontend-Verhalten, insbesondere Cent-Eingabe, Validierungsrückmeldung, Listen- und Fehlerzustände sowie Löschbestätigung.
- GitHub Actions führt Pytest, Vitest, TypeScript-Prüfung und Playwright bei Pull Requests und Änderungen am Hauptbranch aus. Im Repository gibt es noch keine bestehenden Tests, an denen sich diese Phase orientieren könnte.

## Out of Scope

Bearbeiten, Kategorien, Suche, Filter, Detailseiten, Summen und Auswertungen, geplante oder wiederkehrende Zahlungen, Rückerstattungen, Wiederherstellung gelöschter Ausgaben, mehrere Benutzer, Anmeldung, öffentliches Deployment, automatische Agenten-Trigger und das Claude Agent SDK.

## Further Notes

Die Umsetzung kann in vier überprüfbare Arbeitspakete geteilt werden: (1) Repository-Grundgerüst, Compose und Migrationen; (2) API und Pytest; (3) Oberfläche und Vitest; (4) Playwright, GitHub Actions und Startdokumentation. Jedes Arbeitspaket erhält ein GitHub Issue mit Akzeptanzkriterien.

Phase 1 ist abgeschlossen, wenn sich eine Ausgabe über 12,34 € mit vergangenem Zahlungsdatum anlegen lässt, nach Neustart sichtbar bleibt, korrekt sortiert erscheint und nach bestätigtem Löschen dauerhaft fehlt. Nullbetrag, leere Bezeichnung und zukünftiges Zahlungsdatum werden abgelehnt. Alle vereinbarten Prüfungen sind lokal und im Pull Request grün, und ein Mensch hat den Pull Request geprüft.
