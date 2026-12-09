# Persönliche Ausgabenverwaltung

Die [Spezifikation für Phase 1](docs/phase-1-spec.md) beschreibt das minimale Ausgangsprojekt. Die fachlichen Begriffe stehen im [Glossar](GLOSSARY.md).

## Lokal starten

Voraussetzung: Docker mit Compose. Im Repository ausführen:

```sh
docker compose up --build -d
```

Die Oberfläche ist unter <http://127.0.0.1:5173> und die API unter <http://127.0.0.1:8000/api/expenses> erreichbar. Compose startet PostgreSQL und führt ausstehende Migrationen vor dem API-Start aus. Die Datenbank bleibt im Docker-Volume über Container-Neustarts erhalten.

Eine Ausgabe wird mit Bezeichnung, Euro-Betrag mit Komma (etwa `12,34`) und tatsächlichem Zahlungsdatum erfasst. Die API prüft das Datum in `Europe/Berlin`; bei Bedarf lässt sich die Zeitzone mit `APP_TIMEZONE=... docker compose up --build -d` ändern.
Zum dauerhaften Entfernen eine Ausgabe in der Liste über „Löschen“ auswählen und die angezeigte Bestätigung abschließen; „Abbrechen“ erhält die Ausgabe.

Mit `docker compose down` werden die Container gestoppt und die gespeicherten Daten behalten. `docker compose down -v` löscht auch das lokale Datenbank-Volume.

## Tests

Für den API-Test zuerst PostgreSQL starten; er verwendet die separate Datenbank `expenses_test`:

```sh
docker compose up -d --wait db
docker compose run --build --rm --no-deps \
  -e DATABASE_URL=postgresql://expenses:expenses@db:5432/expenses_test \
  -e TEST_DATABASE_URL=postgresql://expenses:expenses@db:5432/expenses_test \
  api python -m pytest -q
```

Frontend- und TypeScript-Prüfung:

```sh
cd web
npm ci
npm test
npm run typecheck
```

Der Browsertest läuft gegen den vollständigen Compose-Stack mit leerer lokaler Datenbank. Er prüft Anlage, Abbruch und bestätigte Löschung auch nach Neuladen und Neustart von Datenbank und API:

```sh
docker compose up --build -d
cd web
npm ci
npx playwright install chromium
npm run test:e2e
```

GitHub Actions führt Pytest, Vitest, TypeScript und Playwright bei Pull Requests und Änderungen an `main` aus. Agenten werden weiterhin nur manuell beauftragt.
