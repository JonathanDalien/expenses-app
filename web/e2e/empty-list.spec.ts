import { expect, test } from "@playwright/test";

test("zeigt die leere Ausgabenliste im laufenden lokalen Stack", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Ausgaben" })).toBeVisible();
  await expect(page.getByText("Noch keine Ausgaben")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
