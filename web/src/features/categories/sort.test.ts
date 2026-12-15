import { describe, expect, it } from "vitest";
import { sortCategoriesByName } from "./sort";

describe("sortCategoriesByName", () => {
  it("sortiert alphabetisch nach deutschem Alphabet, ohne das Original zu ändern", () => {
    const input = [
      { id: 1, name: "Wohnen" },
      { id: 2, name: "Ärzte" },
      { id: 3, name: "Lebensmittel" },
    ];
    expect(sortCategoriesByName(input).map((c) => c.name)).toEqual([
      "Ärzte",
      "Lebensmittel",
      "Wohnen",
    ]);
    expect(input[0].name).toBe("Wohnen");
  });
});
