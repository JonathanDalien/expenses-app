import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("zeigt eine verständliche leere Ausgabenliste", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => [] }),
  );

  render(<App />);

  expect(await screen.findByText("Noch keine Ausgaben")).toBeVisible();
});

test("verwechselt einen Ladefehler nicht mit einer leeren Liste", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

  render(<App />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ausgaben konnten nicht geladen werden",
  );
  expect(screen.queryByText("Noch keine Ausgaben")).not.toBeInTheDocument();
});
