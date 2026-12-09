import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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


test("erfasst 12,34 Euro als 1234 Cent und zeigt die Ausgabe an", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 1, name: "Bahnticket", amount_cents: 1234, paid_on: "2020-12-01" }),
    });
  vi.stubGlobal("fetch", fetchMock);

  render(<App />);
  await screen.findByText("Noch keine Ausgaben");
  fireEvent.change(screen.getByLabelText("Bezeichnung"), { target: { value: "  Bahnticket  " } });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), { target: { value: "12,34" } });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), { target: { value: "2020-12-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByText("Bahnticket")).toBeVisible();
  expect(screen.getByText(/12,34\s*€/)).toBeVisible();
  expect(fetchMock).toHaveBeenLastCalledWith("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Bahnticket", amount_cents: 1234, paid_on: "2020-12-01" }),
  });
});


test("zeigt die API-Meldung für ein zukünftiges Zahlungsdatum", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({ detail: [{ loc: ["body", "paid_on"], msg: "Value error, Zahlungsdatum darf nicht in der Zukunft liegen." }] }),
    });
  vi.stubGlobal("fetch", fetchMock);

  render(<App />);
  await screen.findByText("Noch keine Ausgaben");
  fireEvent.change(screen.getByLabelText("Bezeichnung"), { target: { value: "Ticket" } });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), { target: { value: "1,00" } });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), { target: { value: "2099-01-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Zahlungsdatum darf nicht in der Zukunft liegen");
  expect(screen.getByText("Noch keine Ausgaben")).toBeVisible();
});


test.each([
  ["  ", "12,34", "Bezeichnung"],
  ["Ticket", "0", "positiven Betrag"],
  ["Ticket", "-1", "positiven Betrag"],
  ["Ticket", "12,345", "positiven Betrag"],
])("weist ungültige Formulareingaben zurück: %s / %s", async (name, amount, message) => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByText("Noch keine Ausgaben");

  fireEvent.change(screen.getByLabelText("Bezeichnung"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), { target: { value: amount } });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), { target: { value: "2020-12-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(screen.getByRole("alert")).toHaveTextContent(message);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});


test("meldet einen fehlgeschlagenen Speicherversuch", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByText("Noch keine Ausgaben");

  fireEvent.change(screen.getByLabelText("Bezeichnung"), { target: { value: "Ticket" } });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), { target: { value: "1,00" } });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), { target: { value: "2020-12-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Ausgabe konnte nicht gespeichert werden");
  expect(screen.getByText("Noch keine Ausgaben")).toBeVisible();
});


test("sortiert eine nachgetragene Ausgabe sofort nach Zahlungsdatum ein", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [
      { id: 1, name: "Neu", amount_cents: 100, paid_on: "2020-12-03", created_at: "2020-12-03T10:00:00Z" },
    ] })
    .mockResolvedValueOnce({ ok: true, json: async () => (
      { id: 2, name: "Alt", amount_cents: 100, paid_on: "2020-12-01", created_at: "2020-12-03T11:00:00Z" }
    ) });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByText("Neu");

  fireEvent.change(screen.getByLabelText("Bezeichnung"), { target: { value: "Alt" } });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), { target: { value: "1,00" } });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), { target: { value: "2020-12-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  await screen.findByText("Alt");
  expect(Array.from(screen.getByRole("list", { name: "Ausgabenliste" }).children).map((row) => row.querySelector("span")?.textContent))
    .toEqual(["Neu", "Alt"]);
});
