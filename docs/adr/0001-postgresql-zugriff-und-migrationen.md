# PostgreSQL-Zugriff und SQL-Migrationen beibehalten

Für das Ausgaben-Refactoring behalten wir `psycopg` und die versionierten SQL-Migrationen bei. Das Repository kapselt die Abfragen für die Ausgabentabelle, und der Service kontrolliert die Transaktionsgrenzen. Ein Umstieg auf SQLAlchemy und Alembic würde für die drei bestehenden Operationen zusätzliche Abhängigkeiten und eine Übernahme des Migrationsstands bestehender Datenbanken erfordern.
