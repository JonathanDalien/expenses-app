import { describe, expect, it } from "vitest";
import { filterCategories } from "./filterCategories";

const categories = [
  { id: 1, name: "Sonstiges" },
  { id: 2, name: "Mobilität" },
  { id: 3, name: "Lebensmittel" },
  { id: 4, name: "Wohnen" },
  { id: 5, name: "Gesundheit" },
  { id: 6, name: "Freizeit" },
];

describe("filterCategories", () => {
  it.each(["mobilitat", "MOBIL", "bilit"])("findet Mobilität mit %s", (q) => {
    expect(filterCategories(categories, q).map((c) => c.name)).toEqual([
      "Mobilität",
    ]);
  });

  it("liefert bei leerer Eingabe alle Kategorien", () => {
    expect(filterCategories(categories, "")).toHaveLength(6);
    expect(filterCategories(categories, "  ")).toHaveLength(6);
  });

  it("verändert das Eingabe-Array nicht", () => {
    const copy = categories.map((c) => ({ ...c }));
    filterCategories(categories, "");
    filterCategories(categories, "e");
    expect(categories).toEqual(copy);
  });

  it("sortiert Treffer deutsch alphabetisch wie die ungefilterte Liste", () => {
    expect(filterCategories(categories, "").map((c) => c.name)).toEqual([
      "Freizeit",
      "Gesundheit",
      "Lebensmittel",
      "Mobilität",
      "Sonstiges",
      "Wohnen",
    ]);
    expect(filterCategories(categories, "e").map((c) => c.name)).toEqual([
      "Freizeit",
      "Gesundheit",
      "Lebensmittel",
      "Sonstiges",
      "Wohnen",
    ]);
  });

  it("liefert ohne Treffer eine leere Liste", () => {
    expect(filterCategories(categories, "xyz")).toEqual([]);
  });
});
