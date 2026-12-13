# Architektur der persönlichen Ausgabenverwaltung

FastAPI stellt die JSON-API bereit. React und Vite betreiben die Weboberfläche. Docker Compose startet PostgreSQL, wendet die ausstehenden SQL-Migrationen an und startet anschließend FastAPI mit Uvicorn. Der Vite-Proxy leitet relative Pfade unter `/api` an FastAPI weiter. Der [lokale Start und die Qualitätsprüfungen](README.md) verwenden dieselben Einstiegspunkte wie die Tests.

## API

| Ort unter `api/app` | Verantwortung |
| --- | --- |
| `main.py` | FastAPI erstellen und Router über die öffentlichen Modul-Schnittstellen registrieren |
| `modules/expenses/__init__.py` | Öffentliche Schnittstelle des Ausgabenmoduls mit `expenses_router` |
| `modules/expenses/router.py` | HTTP-Pfade, Dependency Injection, Statuscodes und Fehlerantworten |
| `modules/expenses/schemas.py` | Pydantic-Modelle für Request und Response, Bindung der fachlichen Validatoren und Serialisierung |
| `modules/expenses/service.py` | Fachregeln, Anwendungsfälle und Transaktionen |
| `modules/expenses/repository.py` | Parametrisierte PostgreSQL-Abfragen mit der vom Service übergebenen Verbindung |
| `modules/expenses/models.py` | Fachliches Datenmodell der gespeicherten Ausgabe |
| `db/session.py`, `core/config.py` | Verbindung aufbauen und typisierte Einstellungen aus der Umgebung lesen |
| `migrate.py`, `migrations/` | Versionierte SQL-Dateien ausführen und angewandte Versionen in `schema_migrations` erfassen |

Der Router ruft den Service auf. Der Service öffnet die Verbindung und übergibt sie dem Repository. Der Verbindungskontext schließt die Transaktion mit Commit oder Rollback ab. Das Repository liefert Fachmodelle und der Router verwendet das deklarierte Response-Schema zur Serialisierung. Das Request-Schema bindet die Validatoren aus dem Service ein, damit bestehende Validierungsfehler als HTTP 422 mit ihren Feldpfaden zurückkehren. Ein fehlender Datensatz beim Löschen wird als HTTP 404 ausgegeben.

`core` steht unterhalb von `db`; der Service greift für Transaktionen und Einstellungen auf diese Infrastruktur zu. Router und Schemas dürfen Service und Fachmodelle verwenden. Der direkte Zugriff auf das Repository geht vom Service aus. Die Modul-Schnittstelle exportiert den Router und bei Bedarf ausgewählte Service- oder Modell-Symbole. Beim Zugriff von außen importieren der API-Einstieg und aufrufende Services die benötigten Namen direkt aus dem Modul-Paket. Das Paket führt seine öffentlichen Namen in einer statisch deklarierten Liste oder einem Tupel `__all__`. Der Architekturcheck sperrt Paket- und Sternimporte an dieser Grenze.

Wir behalten `psycopg` und versionierte SQL-Migrationen bei. Beträge bleiben positive ganze Cent bis `2**53 - 1`. Das Zahlungsdatum wird gegen den Kalendertag in `APP_TIMEZONE` geprüft. PostgreSQL liefert die Liste absteigend nach Zahlungsdatum, Erfassungszeitpunkt und Kennung. [ADR 0001 zur Persistenz](docs/adr/0001-postgresql-zugriff-und-migrationen.md)

## Web

| Ort unter `web/src` | Verantwortung |
| --- | --- |
| `main.tsx`, `app/App.tsx` | React starten und die Seite komponieren |
| `pages/ExpensesPage.tsx` | Formular, Liste und Löschdialog über die Feature-Schnittstelle verbinden |
| `features/expenses/index.ts` | Öffentliche Komponenten, Hook und Ausgabentyp exportieren |
| `features/expenses/ExpenseForm.tsx`, `amount.ts` | Eingabe, Validierung und Umrechnung zwischen Euro-Darstellung und ganzen Cent |
| `features/expenses/ExpenseList.tsx`, `DeleteExpenseDialog.tsx` | Listen- und Bestätigungszustände darstellen |
| `features/expenses/useExpenses.ts` | Serverzustand, Listenabruf, Speichern und Entfernen |
| `features/expenses/api.ts` | Typisierte Operationen und Übersetzung der HTTP-Validierungsdetails |
| `shared/api/http.ts` | Gemeinsamer Fetch-Einstieg, `/api`-Präfix und HTTP-Fehler |
| `shared/ui/` | Generische Bausteine im shadcn-Stil mit Tailwind (Button, Input, Label, Card, Alert, natives Select), ohne Fachwissen |
| `shared/lib/cn.ts` | `cn()` zum Zusammenführen von Tailwind-Klassen |
| `style.css` | Einziges globales Stylesheet: Tailwind-Einstieg, Theme-Variablen und automatischer Dark Mode per `prefers-color-scheme` |

Die Abhängigkeiten laufen von `app` zu Seiten, von Seiten zu öffentlichen Feature-Einstiegen und von dort zur gemeinsamen Infrastruktur. App und Seiten dürfen gemeinsame Hilfen unter `shared` importieren. `shared/ui` und `shared/lib` importieren nur innerhalb von `shared` und über relative Pfade. HTTP-Aufrufe delegieren sie an Features. [ADR 0003 zum Styling](docs/adr/0003-shadcn-mit-tailwind-als-styling-grundlage.md) Ein Feature kann die ausdrücklich exportierten Symbole eines anderen Features über dessen `index.ts` verwenden. Der Architekturcheck wertet auch Re-Exports und reine Typimporte aus und sperrt `import.meta.glob` unter `src`, weil dessen von Vite aufgelöste Importe im statischen Importgraphen fehlen.

Beim Speichern übergibt das Formular validierte Eingaben an den Hook. Nach erfolgreichem POST leert das Formular die Eingaben und der Hook lädt die kanonisch sortierte Liste. Schlägt der Folgeabruf fehl, zeigt der Hook die gespeicherte Ausgabe mit einer Warnung an, sofern sie weiterhin vorhanden ist. Eine verspätete Antwort des Erstabrufs ergänzt die Liste nach Kennung und Zahlungsdatum. Sobald der Folgeabruf erfolgreich war, gilt dessen neuere Liste. Der Löschdialog bestätigt die ausgewählte Ausgabe und bleibt bei einem Löschfehler für einen weiteren Versuch geöffnet. Nach erfolgreichem DELETE entfernt der Hook die Ausgabe aus der sichtbaren Liste und aus noch ausstehenden Listenabrufen.

## Beispiel für ein neues Feature

Eine neue Kategorienliste wäre ein eigener Ablauf von `GET /api/categories` bis zur Anzeige. Die Pfade folgen dem Ausgabenmodul.

1. Ergänze `api/app/migrations/002_create_categories.sql` mit der Tabelle für Kennung und Namen. In `app/modules/categories/models.py` beschreibt `Category` einen gespeicherten Datensatz. `repository.py` liest Kategorien mit einer definierten Sortierung und bildet die Zeilen auf dieses Modell ab.
2. `service.py` implementiert `CategoryService.list()`. Der Service öffnet den Verbindungskontext aus `app.db.session` und ruft das Repository auf. `schemas.py` definiert `CategoryResponse` mit Kennung und Name. `router.py` bindet den Service per FastAPI Dependency Injection ein und deklariert `list[CategoryResponse]` als HTTP-200-Antwort. Registriere den Router über die öffentliche Schnittstelle des Moduls.

   ```python
   # app/modules/categories/__init__.py
   from .router import router as categories_router

   __all__ = ["categories_router"]
   ```

   ```python
   # app/main.py
   from app.modules.categories import categories_router

   app.include_router(categories_router)
   ```

3. In `web/src/features/categories/api.ts` definiert `Category` den JSON-Vertrag. `fetchCategories()` ruft `apiRequestJson<Category[]>("/categories")` aus `shared/api/http.ts` auf. `useCategories.ts` besitzt den Lade-, Fehler- und Listenstatus. `CategoryList.tsx` zeigt die Kategorien und die Zustände an. `index.ts` gibt Hook, Liste und bei Bedarf den Typ öffentlich frei.
4. `pages/CategoriesPage.tsx` verbindet Hook und Liste über den öffentlichen Import `../features/categories`. `app/App.tsx` komponiert diese Seite als auswählbare Ansicht neben `ExpensesPage`.
5. Prüfe in einem HTTP-Test gegen PostgreSQL die leere Liste, die gespeicherte und sortierte Liste sowie das OpenAPI-Schema. Rendere die Seite im Vitest-Test und steuere über `fetch` leere, erfolgreiche und fehlgeschlagene Antworten. Prüfe den Einstieg in die neue Ansicht im Browser gegen den Compose-Stack. Führe die Importprüfungen für den neuen Zuschnitt aus.

Die [Qualitätsprüfungen](README.md#qualitätsprüfungen) prüfen das produktive Layout und lassen gezielte Importbeispiele gegen dieselben Regeln laufen.
