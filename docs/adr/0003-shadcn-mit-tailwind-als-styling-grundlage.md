# shadcn/ui mit Tailwind CSS als Styling-Grundlage des Webs

Das Web nutzt Tailwind CSS v4 über `@tailwindcss/vite` und Bausteine im Stil von shadcn/ui. Die Bausteine liegen als Quellcode unter `web/src/shared/ui`, die Hilfsfunktion `cn()` unter `web/src/shared/lib`. Generische UI-Bausteine sind modulübergreifende technische Hilfen und gehören in die Infrastrukturschicht `shared`. Der Architekturcheck erlaubt das ohne Regeländerung. `web/src/style.css` bleibt der einzige globale Stylesheet-Import und enthält die Theme-Variablen mit dem bestehenden Grün (`#256548`) als `primary`. Der Dark Mode folgt `prefers-color-scheme` ohne Umschalter. Importe in `shared` sind relativ, weil ein Pfad-Alias in tsconfig und Vite gepflegt werden müsste.

Der Löschdialog bleibt ein eigener Dialog mit `role="dialog"`. Der shadcn-AlertDialog wird nicht eingeführt, damit Bedienung, Rollen und Löschablauf unverändert bleiben. Die Auswahl der Kategorie ist in [ADR 0004](0004-kategorie-auswahl-als-durchsuchbare-combobox.md) geregelt.

## Considered Options

- Handgeschriebenes CSS beibehalten: verworfen, weil es kein modernes Erscheinungsbild und keinen Dark Mode liefert.
- shadcn-AlertDialog verwenden: verworfen, weil er Bedienung und Testabfragen des Löschdialogs verändern würde.

## Consequences

Alt-CSS für Liste und Löschdialog bleibt bis zu ihrer Umstellung erhalten. Neue Abhängigkeiten sind Tailwind, `clsx`, `tailwind-merge` und `class-variance-authority`.
