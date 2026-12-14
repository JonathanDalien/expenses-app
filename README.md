# Persönliche Ausgabenverwaltung

Die [Spezifikation für Phase 1](docs/phase-1-spec.md) beschreibt das minimale Ausgangsprojekt. Die fachlichen Begriffe stehen im [Glossar](GLOSSARY.md).

## Lokal starten

Voraussetzung: Docker mit Compose. Im Repository ausführen:

```sh
docker compose up --build -d
```

Die Oberfläche ist unter <http://127.0.0.1:5173> und die API unter <http://127.0.0.1:8000/api/expenses> erreichbar. Compose startet PostgreSQL und führt ausstehende Migrationen vor dem API-Start aus. Die Datenbank bleibt im Docker-Volume über Container-Neustarts erhalten.

Den Status der lokalen Dienste prüfen:

```sh
docker compose ps -a
```

Die Dienste `db`, `api` und `web` laufen nach dem Start. `migrate` erscheint nach erfolgreichem Abschluss als `Exited (0)`; das ist kein Fehler.

Eine Ausgabe wird mit Bezeichnung, Euro-Betrag mit Komma (etwa `12,34`) und tatsächlichem Zahlungsdatum erfasst. Die API prüft das Datum in `Europe/Berlin`; bei Bedarf lässt sich die Zeitzone mit `APP_TIMEZONE=... docker compose up --build -d` ändern.
Der Betrag wird als ganze Cent-Zahl gespeichert. Die API akzeptiert Werte von 1 bis 9.007.199.254.740.991 Cent; damit bleiben Beträge im Browser exakt darstellbar.
Zum dauerhaften Entfernen eine Ausgabe in der Liste über „Löschen“ auswählen und die angezeigte Bestätigung abschließen; „Abbrechen“ erhält die Ausgabe.

Mit `docker compose down` werden die Container gestoppt und die gespeicherten Daten behalten. `docker compose down -v` löscht auch das lokale Datenbank-Volume.

### Portkonflikte beim Start

Compose veröffentlicht die Web-Oberfläche auf Port 5173 und die API auf Port 8000, jeweils nur auf `127.0.0.1`. Ist einer der Ports schon belegt, bricht `docker compose up` mit einer Meldung wie `Bind for 127.0.0.1:8000 failed: port is already allocated` oder `address already in use` ab. Im Status von `docker compose ps -a` fehlt dann der betroffene Dienst (`api` oder `web`).

Den Prozess am betroffenen Port ermitteln (hier 8000, für 5173 entsprechend ersetzen):

```sh
lsof -nP -iTCP:8000 -sTCP:LISTEN
```

Die Ausgabe nennt Programm und Prozess-ID. Ist es ein anderer Docker-Container, zeigt `docker ps --filter publish=8000` seinen Namen. Diese Prozesse und Container bleiben unverändert; beenden oder entfernen musst du nichts.

Stattdessen einen freien Port über die vorhandenen Einstellungen `API_PORT` und `WEB_PORT` wählen:

```sh
API_PORT=8001 WEB_PORT=5174 docker compose up --build -d
```

Die Oberfläche ist dann unter <http://127.0.0.1:5174> und die API unter <http://127.0.0.1:8001/api/expenses> erreichbar. Die Variablen müssen bei jedem weiteren `docker compose`-Aufruf für dieses Setup (etwa `ps` oder `down`) wieder gesetzt sein. Die gespeicherten Daten bleiben dabei unberührt, weil Container und Volume gleich bleiben.

## Qualitätsprüfungen

CI führt dieselben Prüfungen bei Pull Requests und Änderungen an `main` aus. Die Modulgrenzen stehen in [ARCHITECTURE.md](ARCHITECTURE.md).

Für parallele Docker-Prüfungen braucht jeder Aufruf einen eigenen `COMPOSE_PROJECT_NAME`. API-Start und Browsertests brauchen zusätzlich getrennte Hostports.

### API-Format, Lint, Typen und Architektur

Mit Python 3.12 aus dem Repository starten. Die statischen Prüfungen benötigen keine Datenbank. Die Qualitätssuite prüft die Importregeln und meldet doppelte Nummern in `api/app/migrations`.

```sh
cd api
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-quality.txt
python -m ruff format --check app tests quality
python -m ruff check app tests quality
python -m mypy
python quality/check_architecture.py
python -m pytest -q quality
```

`python -m ruff format app tests quality` formatiert die API-Dateien.

### HTTP-Tests mit PostgreSQL

Im Repository ausführen. Die HTTP-Tests migrieren und leeren die separate Datenbank `expenses_test` in einem eigenen Compose-Projekt. `COMPOSE_PROJECT_NAME` wählt das Projekt. PostgreSQL ist nur innerhalb des Compose-Netzes erreichbar.

```sh
project="${COMPOSE_PROJECT_NAME:-expenses-http-check}"
docker compose -p "$project" up -d --wait db
docker compose -p "$project" run --build --rm --no-deps \
  -e DATABASE_URL=postgresql://expenses:expenses@db:5432/expenses_test \
  -e TEST_DATABASE_URL=postgresql://expenses:expenses@db:5432/expenses_test \
  api python -m pytest -q
docker compose -p "$project" down -v
```

### Backend-Start

`./scripts/check-api-start.sh` startet im Repository die API mit PostgreSQL und Migrationen. Der Aufruf prüft `GET /api/expenses` auf HTTP 200 mit leerer Liste und räumt sein Compose-Projekt samt Test-Volume auf. Der Prüfport ist standardmäßig 28000 und lässt sich mit `API_PORT` ändern. Mit `COMPOSE_PROJECT_NAME` lässt sich ein eigener Projektname vorgeben. Ohne Vorgabe erzeugt das Skript für jeden Aufruf einen Namen.

### Web-Format, Lint, Typen, Architektur, Tests und Build

Mit Node.js 22 ab Version 22.13 aus dem Repository starten.

```sh
cd web
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run architecture
npm run test:architecture
npm test
npm run build
```

`npm run format` formatiert die Web-Dateien. Der Produktionsbuild landet unter `web/dist`.

### Browsertests

Playwright startet einen eigenen Compose-Stack auf den Ports 15173 (Web) und 18000 (API). Beide Ports müssen frei sein. `WEB_PORT` und `API_PORT` überschreiben die Standardports. `COMPOSE_PROJECT_NAME` wählt das Projekt. Ohne Vorgabe leitet Playwright den Projektnamen aus dem Repository-Pfad ab. Das Test-Volume wird vor und nach jedem Lauf entfernt. Die Tests prüfen leere Liste, persistente Anlage, Abbruch und bestätigte Löschung, einschließlich eines Neustarts von PostgreSQL und API.

```sh
cd web
npm ci
npx playwright install chromium
npm run test:e2e
```

Auf Linux installiert `npx playwright install --with-deps chromium` auch die Systemabhängigkeiten, wie in CI.
