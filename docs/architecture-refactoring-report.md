# Abschlussbericht zum Architekturrefactoring

Der Umbau für [Issue #6](https://github.com/JonathanDalien/expenses-app/issues/6) baut auf Phase 1 (`0764ac9`) auf. Ursprünglich lagen HTTP, Validierung und SQL im API-Einstieg. Die React-Anwendung bündelte Darstellung, Formulare und Serverzustand. Die Schritte für [Auflisten](https://github.com/JonathanDalien/expenses-app/issues/7), [Anlegen](https://github.com/JonathanDalien/expenses-app/issues/8) und [Löschen](https://github.com/JonathanDalien/expenses-app/issues/9) verlagerten die Verantwortung in das jeweilige Ausgabenmodul. [Issue #10](https://github.com/JonathanDalien/expenses-app/issues/10) ergänzt verbindliche Importregeln, Prüfungen und den Regressionstest für die überlappende Löschung. [ARCHITECTURE.md](../ARCHITECTURE.md) beschreibt den endgültigen Zuschnitt und die Entscheidungen.

## API- und Datenbankkompatibilität

Der Vergleich lief gegen zwei aufeinanderfolgende API-Versionen mit demselben isolierten PostgreSQL-Volume. Unter Phase 1 wurde eine Ausgabe angelegt. Nach dem Wechsel zur refaktorierten API lieferte GET dieselbe gespeicherte Zeile einschließlich Kennung, Euro-Cent, Zahlungsdatum und UTC-Zeitstempel. `schema_migrations` enthielt weiterhin genau `001_create_expenses.sql`. SQL-Migration, PostgreSQL-Initialisierung und Compose-Volume-Definition sind im Repository unverändert.

Der HTTP-Vergleich bestätigte GET 200 für leere und gefüllte Listen, POST 201 mit denselben Feldern und Werten abgesehen von neuer Kennung und neuem Zeitstempel, POST 422 mit identischen Validierungsdetails und deren Reihenfolge, DELETE 204 ohne Antwortkörper und DELETE 404 mit derselben Fehlermeldung. Im Review wurden 24 repräsentative Antwortkörper für POST 422 bytegenau verglichen. OpenAPI enthält dieselben Pfade, Methoden und Statuscodes. GET und POST beschreiben die Ausgabefelder jetzt über ein gemeinsames konkretes Response-Schema.

## Gemessene Prüfungen

Lokal mit Python 3.12, Node.js 22 und Docker Compose ausgeführt. Die Befehle stehen in der [README](../README.md#qualitätsprüfungen).

| Prüfung | Phase 1 (`0764ac9`) | Nach dem Refactoring |
| --- | --- | --- |
| Pytest gegen PostgreSQL | 15 bestanden | 20 bestanden |
| Vitest | 15 bestanden | 22 bestanden |
| TypeScript | Bestanden | Bestanden |
| Vite-Produktionsbuild | Bestanden | Bestanden über `npm run build` |
| Playwright mit Chromium und Compose | 3 bestanden | 3 bestanden, einschließlich Neustart und Persistenz |
| Ruff-Format, Ruff-Lint und mypy | | Bestanden |
| Prettier und ESLint | | Bestanden |
| API-Architektur | | 14 Python-Module geprüft, 11 Prüfbeispiele bestanden |
| Web-Architektur | | Importgraph geprüft, 9 Prüfbeispiele bestanden |
| FastAPI-Start über Compose mit PostgreSQL | | GET `/api/expenses` lieferte HTTP 200 mit `[]` |

Die Import-Prüfbeispiele belegen erlaubte Importe, verbotene Schichtimporte, Zugriffe auf fremde Interna und Zyklen auf Datei- und Modulebene. Die Beispiele aus dem Review prüfen zusätzlich private Python-Pfade namens `public`, Paketimporte über Modulgrenzen, nicht deklarierte Exporte, direkte HTTP-Importe aus App und Seiten sowie Vite-Glob-Importe. Die Negativbeispiele prüfen den Fehlercode und die erwartete Importkante. Die Vitest-Regressionstests reproduzierten verschwundene vorhandene Ausgaben, doppelte Listeneinträge und wieder sichtbare gelöschte Ausgaben. Sie prüfen auch die Sortierung der zusammengeführten Liste und den Vorrang eines erfolgreichen neueren Folgeabrufs.

## Einschränkungen

- Starlette meldet im HTTP-Testlauf weiterhin eine Deprecation-Warnung zu `TestClient` und `httpx`.
- Die Importprüfungen erfassen statisch auflösbare Importe einschließlich Typimporten. Deklarierte Python-Exporte prüft der API-Check im Quelltext. Der Web-Check sperrt Vites `import.meta.glob` direkt, weil es im Importgraphen nicht erfasst wird. Zur Laufzeit konstruierte Modulnamen entziehen sich der Prüfung.
- Die Browsertests verwenden Chromium auf festen lokalen Ports. Die GitHub-Actions-Konfiguration liegt im Branch, und die gemessenen Ergebnisse stammen aus lokalen Läufen.
