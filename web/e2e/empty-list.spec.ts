import { expect, test, type Page } from "@playwright/test";
import { restartDatabaseAndApi } from "./stack";

async function chooseCategory(page: Page, name: string) {
  const trigger = page
    .locator("form")
    .getByRole("combobox", { name: "Kategorie" });
  await trigger.click();
  const search = page.getByRole("combobox", { name: "Kategorie suchen" });
  await search.fill(name.slice(0, 4).toLowerCase());
  await page
    .getByRole("listbox")
    .getByRole("option", { name, exact: true })
    .click();
  await expect(trigger).toHaveText(name);
}

test("zeigt die leere Ausgabenliste im laufenden lokalen Stack", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Ausgaben" })).toBeVisible();
  await expect(
    page.getByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("legt 12,34 Euro an und findet die Ausgabe nach Browser- und Container-Neustart", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await page.getByLabel("Bezeichnung").fill("  Bahnticket  ");
  await page.getByLabel("Betrag (€)").fill("12,34");
  await page.getByLabel("Zahlungsdatum").fill("2020-12-01");
  await chooseCategory(page, "Mobilität");
  await page.getByRole("button", { name: "Ausgabe anlegen" }).click();

  const row = page
    .getByRole("table", { name: "Ausgabenliste" })
    .getByRole("row")
    .filter({ hasText: "Bahnticket" });
  await expect(row).toContainText(/12,34\s*€/);
  await expect(row).toContainText("2020-12-01");

  await page.getByLabel("Bezeichnung").fill("Kaffee");
  await page.getByLabel("Betrag (€)").fill("1,00");
  await page.getByLabel("Zahlungsdatum").fill("2020-12-01");
  await chooseCategory(page, "Mobilität");
  await page.getByRole("button", { name: "Ausgabe anlegen" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Kaffee" }),
  ).toBeVisible();

  await page.getByLabel("Bezeichnung").fill("Brot");
  await page.getByLabel("Betrag (€)").fill("2,00");
  await page.getByLabel("Zahlungsdatum").fill("2020-12-02");
  await chooseCategory(page, "Mobilität");
  await page.getByRole("button", { name: "Ausgabe anlegen" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Brot" })).toBeVisible();
  const names = page
    .getByRole("table", { name: "Ausgabenliste" })
    .locator("tbody tr td:first-child");
  await expect(names).toHaveText(["Brot", "Kaffee", "Bahnticket"]);

  await page.getByLabel("Bezeichnung").fill("Zukunft");
  await page.getByLabel("Betrag (€)").fill("1,00");
  await page.getByLabel("Zahlungsdatum").fill("2999-01-01");
  await chooseCategory(page, "Mobilität");
  await page.getByRole("button", { name: "Ausgabe anlegen" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Zahlungsdatum darf nicht in der Zukunft liegen",
  );
  await expect(names).toHaveText(["Brot", "Kaffee", "Bahnticket"]);

  await page.reload();
  await expect(row).toContainText(/12,34\s*€/);
  await expect(names).toHaveText(["Brot", "Kaffee", "Bahnticket"]);

  await restartDatabaseAndApi(page);

  await page.reload();
  await expect(row).toContainText(/12,34\s*€/);
  await expect(names).toHaveText(["Brot", "Kaffee", "Bahnticket"]);
});

test("bricht eine Löschung ab und entfernt die Ausgabe erst nach Bestätigung dauerhaft", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await page.getByLabel("Bezeichnung").fill("Löschtest Beleg");
  await page.getByLabel("Betrag (€)").fill("12,34");
  await page.getByLabel("Zahlungsdatum").fill("2020-12-01");
  await chooseCategory(page, "Mobilität");
  await page.getByRole("button", { name: "Ausgabe anlegen" }).click();

  const row = page
    .getByRole("table", { name: "Ausgabenliste" })
    .getByRole("row")
    .filter({ hasText: "Löschtest Beleg" });
  await expect(row).toContainText(/12,34\s*€/);
  await row.getByRole("button", { name: "Löschtest Beleg löschen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Löschtest Beleg");
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(row).toBeVisible();

  await page.reload();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Löschtest Beleg löschen" }).click();
  await dialog.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);

  const readyList = page
    .getByRole("table", { name: "Ausgabenliste" })
    .or(
      page.getByText(
        "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
      ),
    );
  await page.reload();
  await expect(readyList).toBeVisible();
  await expect(row).toHaveCount(0);
  await restartDatabaseAndApi(page);
  await page.reload();
  await expect(readyList).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("speichert die Kategorie „Lebensmittel“ und zeigt sie nach dem Neuladen", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Bezeichnung").fill("Wocheneinkauf Kategorie-Test");
  await page.getByLabel("Betrag (€)").fill("45,80");
  await page.getByLabel("Zahlungsdatum").fill("2020-12-01");
  await chooseCategory(page, "Lebensmittel");
  await page.getByRole("button", { name: "Ausgabe anlegen" }).click();

  const row = page
    .getByRole("table", { name: "Ausgabenliste" })
    .getByRole("row")
    .filter({ hasText: "Wocheneinkauf Kategorie-Test" });
  await expect(row).toContainText("Lebensmittel");

  await page.reload();
  await expect(row).toContainText(/45,80\s*€/);
  await expect(row).toContainText("Lebensmittel");
  await expect(row).not.toContainText("Ohne Kategorie");
});

test("filtert nach Kategorie, löscht gefiltert und setzt den Filter beim Neuladen zurück", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const kino = `Kinokarte ${suffix}`;
  const yoga = `Yogakurs ${suffix}`;
  const arzt = `Arztbesuch ${suffix}`;
  const filter = page.getByRole("combobox", { name: "Kategoriefilter" });
  const table = page.getByRole("table", { name: "Ausgabenliste" });
  const rowOf = (name: string) =>
    table.getByRole("row").filter({ hasText: name });

  await page.goto("/");

  const create = async (
    name: string,
    amount: string,
    category: "Freizeit" | "Gesundheit",
  ) => {
    await page.getByLabel("Bezeichnung").fill(name);
    await page.getByLabel("Betrag (€)").fill(amount);
    await page.getByLabel("Zahlungsdatum").fill("2020-12-01");
    await chooseCategory(page, category);
    await page.getByRole("button", { name: "Ausgabe anlegen" }).click();
    await expect(rowOf(name)).toBeVisible();
    await expect(filter).toHaveText("Alle Kategorien");
  };

  await create(kino, "10,00", "Freizeit");
  await create(yoga, "5,50", "Freizeit");
  await create(arzt, "20,25", "Gesundheit");

  await filter.click();
  await page.getByRole("combobox", { name: "Kategorie suchen" }).fill("freiz");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Freizeit", exact: true })
    .click();
  await expect(rowOf(kino)).toBeVisible();
  await expect(rowOf(yoga)).toBeVisible();
  await expect(rowOf(arzt)).toHaveCount(0);
  await expect(
    page.getByRole("row", { name: /Summe:\s*15,50\s*€/ }),
  ).toBeVisible();
  await expect(page.getByText("2 Ausgaben", { exact: true })).toBeVisible();

  await rowOf(yoga)
    .getByRole("button", { name: `${yoga} löschen` })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(yoga);
  await dialog.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(dialog).toBeHidden();
  await expect(rowOf(yoga)).toHaveCount(0);
  await expect(filter).toHaveText("Freizeit");
  await expect(
    page.getByRole("row", { name: /Summe:\s*10,00\s*€/ }),
  ).toBeVisible();
  await expect(page.getByText("1 Ausgabe", { exact: true })).toBeVisible();

  await page.reload();
  await expect(filter).toHaveText("Alle Kategorien");
  await expect(rowOf(kino)).toBeVisible();
  await expect(rowOf(arzt)).toBeVisible();
  await expect(rowOf(yoga)).toHaveCount(0);
});

test("sortiert nach höchstem Betrag, kombiniert mit Kategoriefilter, behält die Sortierung beim Speichern und Löschen und setzt sie beim Neuladen zurück", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const a = `Sortierung A ${suffix}`;
  const b = `Sortierung B ${suffix}`;
  const c = `Sortierung C ${suffix}`;
  const d = `Sortierung D ${suffix}`;
  const filter = page.getByRole("combobox", { name: "Kategoriefilter" });
  const table = page.getByRole("table", { name: "Ausgabenliste" });
  const newest = page.getByRole("button", { name: "Neueste zuerst" });
  const highest = page.getByRole("button", { name: "Höchster Betrag zuerst" });
  const rowOf = (name: string) =>
    table.getByRole("row").filter({ hasText: name });
  const mine = table
    .locator("tbody tr td:first-child")
    .filter({ hasText: suffix });

  await page.goto("/");

  const create = async (
    name: string,
    amount: string,
    paidOn: string,
    category: "Freizeit" | "Gesundheit",
  ) => {
    await page.getByLabel("Bezeichnung").fill(name);
    await page.getByLabel("Betrag (€)").fill(amount);
    await page.getByLabel("Zahlungsdatum").fill(paidOn);
    await chooseCategory(page, category);
    await page.getByRole("button", { name: "Ausgabe anlegen" }).click();
    await expect(rowOf(name)).toBeVisible();
  };

  await create(a, "5,00", "2020-12-01", "Freizeit");
  await create(b, "50,00", "2020-11-01", "Gesundheit");
  await create(c, "20,00", "2020-12-05", "Freizeit");

  await expect(newest).toHaveAttribute("aria-pressed", "true");
  await expect(mine).toHaveText([c, a, b]);

  await highest.click();
  await expect(highest).toHaveAttribute("aria-pressed", "true");
  await expect(newest).toHaveAttribute("aria-pressed", "false");
  await expect(mine).toHaveText([b, c, a]);

  await filter.click();
  await page.getByRole("combobox", { name: "Kategorie suchen" }).fill("freiz");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Freizeit", exact: true })
    .click();
  await expect(filter).toHaveText("Freizeit");
  await expect(mine).toHaveText([c, a]);

  await create(d, "30,00", "2020-12-02", "Freizeit");
  await expect(filter).toHaveText("Alle Kategorien");
  await expect(highest).toHaveAttribute("aria-pressed", "true");
  await expect(mine).toHaveText([b, d, c, a]);

  await rowOf(c)
    .getByRole("button", { name: `${c} löschen` })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(dialog).toBeHidden();
  await expect(highest).toHaveAttribute("aria-pressed", "true");
  await expect(mine).toHaveText([b, d, a]);

  await page.reload();
  await expect(newest).toHaveAttribute("aria-pressed", "true");
  await expect(highest).toHaveAttribute("aria-pressed", "false");
  await expect(mine).toHaveText([d, a, b]);
});

test("zeigt den Durchschnitt je Ausgabe und passt ihn nach dem Kategoriefilter an", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const filter = page.getByRole("combobox", { name: "Kategoriefilter" });
  const table = page.getByRole("table", { name: "Ausgabenliste" });
  const rowOf = (name: string) =>
    table.getByRole("row").filter({ hasText: name });

  await page.goto("/");

  const create = async (
    name: string,
    amount: string,
    category: "Wohnen" | "Sonstiges",
  ) => {
    await page.getByLabel("Bezeichnung").fill(name);
    await page.getByLabel("Betrag (€)").fill(amount);
    await page.getByLabel("Zahlungsdatum").fill("2020-12-01");
    await chooseCategory(page, category);
    await page.getByRole("button", { name: "Ausgabe anlegen" }).click();
    await expect(rowOf(name)).toBeVisible();
  };

  await create(`Durchschnitt A ${suffix}`, "10,00", "Wohnen");
  await create(`Durchschnitt B ${suffix}`, "6,24", "Wohnen");
  await create(`Durchschnitt C ${suffix}`, "3,00", "Sonstiges");

  await filter.click();
  await page.getByRole("combobox", { name: "Kategorie suchen" }).fill("wohn");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Wohnen", exact: true })
    .click();
  await expect(
    page.getByRole("row", { name: /Durchschnitt:\s*8,12\s*€/ }),
  ).toBeVisible();

  await filter.click();
  await page.getByRole("combobox", { name: "Kategorie suchen" }).fill("sons");
  await page
    .getByRole("listbox")
    .getByRole("option", { name: "Sonstiges", exact: true })
    .click();
  await expect(
    page.getByRole("row", { name: /Durchschnitt:\s*3,00\s*€/ }),
  ).toBeVisible();
});
