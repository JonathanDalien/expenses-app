# shadcn/ui mit Tailwind CSS als Styling-Grundlage des Webs

Das Web nutzt Tailwind CSS v4 über `@tailwindcss/vite` und Bausteine im Stil von shadcn/ui. Die Bausteine liegen als Quellcode unter `web/src/shared/ui`, die Hilfsfunktion `cn()` unter `web/src/shared/lib`. Generische UI-Bausteine sind modulübergreifende technische Hilfen und gehören in die Infrastrukturschicht `shared`. Der Architekturcheck erlaubt das ohne Regeländerung. `web/src/style.css` bleibt der einzige globale Stylesheet-Import und enthält die Theme-Variablen mit dem bestehenden Grün (`#256548`) als `primary`. Der Dark Mode folgt `prefers-color-scheme` ohne Umschalter. Importe in `shared` sind relativ, weil ein Pfad-Alias in tsconfig und Vite gepflegt werden müsste.

Die Kategorie bleibt ein natives `<select>` im Input-Stil, und der Löschdialog bleibt ein eigener Dialog mit `role="dialog"`. Radix-Select und shadcn-AlertDialog werden nicht eingeführt, damit Bedienung, Rollen und Löschablauf unverändert bleiben.

## Considered Options

- Handgeschriebenes CSS beibehalten: verworfen, weil es kein modernes Erscheinungsbild und keinen Dark Mode liefert.
- Radix-Select und AlertDialog verwenden: verworfen, weil sie Bedienung und Testabfragen verändern würden.

## Consequences

Alt-CSS für Liste und Löschdialog bleibt bis zu ihrer Umstellung erhalten. Neue Abhängigkeiten sind Tailwind, `clsx`, `tailwind-merge` und `class-variance-authority`.
