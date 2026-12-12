import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function submitTicket() {
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Ticket" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "12,34" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2020-12-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));
}

function deferResponse() {
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  return { pending, finish };
}

test("zeigt eine verständliche leere Ausgabenliste", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => [] }),
  );

  render(<App />);

  expect(screen.getByRole("status")).toHaveTextContent(
    "Ausgaben werden geladen",
  );
  expect(screen.queryByText(/Gesamt:/)).not.toBeInTheDocument();
  expect(
    await screen.findByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByText(/Gesamt:/)).not.toBeInTheDocument();
  expect(screen.getByText("Expenses")).toBeVisible();
});

test("verwechselt einen Ladefehler nicht mit einer leeren Liste", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

  render(<App />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ausgaben konnten nicht geladen werden",
  );
  expect(
    screen.queryByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/Gesamt:/)).not.toBeInTheDocument();
});

test("führt die Gesamtsumme nach dem Anlegen und Löschen nach", async () => {
  const ticket = {
    id: 1,
    name: "Bahnticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
  };
  const coffee = { ...ticket, id: 2, name: "Ticket", amount_cents: 300 };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([ticket]))
      .mockResolvedValueOnce(Response.json(coffee, { status: 201 }))
      .mockResolvedValueOnce(Response.json([coffee, ticket]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 })),
  );
  render(<App />);

  expect(await screen.findByText("Gesamt: 12,34 €")).toBeVisible();
  submitTicket();
  expect(await screen.findByText("Gesamt: 15,34 €")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  expect(await screen.findByText("Gesamt: 3,00 €")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Ticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  expect(
    await screen.findByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/Gesamt:/)).not.toBeInTheDocument();
});

test("zeigt eine erfolgreich angelegte Ausgabe nach einem anfänglichen Ladefehler", async () => {
  const created = {
    id: 1,
    name: "Ticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
  };
  const fetchMock = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ ok: true, json: async () => created })
    .mockResolvedValueOnce({ ok: true, json: async () => [created] });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  await screen.findByText(/Ausgaben konnten nicht geladen werden/);
  submitTicket();

  expect(await screen.findByText("Ticket")).toBeVisible();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(
    screen.queryByText(/Ausgaben konnten nicht geladen werden/),
  ).not.toBeInTheDocument();
});

test.each([
  ["behält die angelegte Ausgabe", false, 1],
  ["behält die nach dem Folgefehler bestätigte Löschung bei", true, 0],
])(
  "%s, wenn der erste Abruf später eintrifft",
  async (_, remove, expectedCount) => {
    const created = {
      id: 1,
      name: "Ticket",
      amount_cents: 1234,
      paid_on: "2020-12-01",
      created_at: "2020-12-03T10:00:00+00:00",
    };
    const initialLoad = deferResponse();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockReturnValueOnce(initialLoad.pending)
        .mockResolvedValueOnce(Response.json(created, { status: 201 }))
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(new Response(null, { status: 204 })),
    );
    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Ausgaben werden geladen",
    );
    submitTicket();

    expect(await screen.findByText("Ticket")).toBeVisible();
    if (remove) {
      fireEvent.click(screen.getByRole("button", { name: "Ticket löschen" }));
      fireEvent.click(
        screen.getByRole("button", { name: "Endgültig löschen" }),
      );
      await screen.findByText(
        "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
      );
    }
    const existing = {
      ...created,
      id: 2,
      name: "Kaffee",
      paid_on: "2020-12-02",
    };
    await act(async () => {
      initialLoad.finish(
        Response.json(remove ? [existing, created] : [existing]),
      );
    });

    expect(screen.queryAllByText("Ticket")).toHaveLength(expectedCount);
    expect(screen.getByText("Kaffee")).toBeVisible();
    expect(
      screen
        .getAllByRole("listitem")
        .map((row) => row.querySelector("span")?.textContent),
    ).toEqual(remove ? ["Kaffee"] : ["Kaffee", "Ticket"]);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ausgaben konnten nicht vollständig geladen werden. Bitte lade die Seite erneut.",
    );
    expect(screen.getByLabelText("Bezeichnung")).toHaveValue("");
  },
);

test("behält die neuere Liste, wenn der erste Abruf später eintrifft", async () => {
  const created = {
    id: 1,
    name: "Ticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
    created_at: "2020-12-03T10:00:00+00:00",
  };
  const initialLoad = deferResponse();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockReturnValueOnce(initialLoad.pending)
      .mockResolvedValueOnce(Response.json(created, { status: 201 }))
      .mockResolvedValueOnce(Response.json([created])),
  );
  render(<App />);
  submitTicket();

  expect(await screen.findByText("Ticket")).toBeVisible();
  const stale = { ...created, id: 2, name: "Kaffee" };
  await act(async () => {
    initialLoad.finish(Response.json([stale]));
  });

  expect(screen.getByText("Ticket")).toBeVisible();
  expect(screen.queryByText("Kaffee")).not.toBeInTheDocument();
});

test.each([
  ["zeigt die bereits geladene Ausgabe nur einmal", false, 1],
  ["behält die bestätigte Löschung der bereits geladenen Ausgabe bei", true, 0],
])("%s, wenn der Folgeabruf fehlschlägt", async (_, remove, expectedCount) => {
  const created = {
    id: 1,
    name: "Ticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
    created_at: "2020-12-03T10:00:00+00:00",
  };
  const existing = { ...created, id: 2, name: "Kaffee" };
  const initialLoad = deferResponse();
  const refresh = deferResponse();
  const fetchMock = vi
    .fn()
    .mockReturnValueOnce(initialLoad.pending)
    .mockResolvedValueOnce(Response.json(created, { status: 201 }))
    .mockReturnValueOnce(refresh.pending)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  submitTicket();
  await waitFor(() =>
    expect(fetchMock).toHaveBeenNthCalledWith(3, "/api/expenses"),
  );

  await act(async () => {
    initialLoad.finish(Response.json([existing, created]));
  });
  expect(screen.getByText("Ticket")).toBeVisible();
  if (remove) {
    fireEvent.click(screen.getByRole("button", { name: "Ticket löschen" }));
    fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
    await waitFor(() => expect(screen.queryByText("Ticket")).toBeNull());
  }

  await act(async () => {
    refresh.finish(new Response(null, { status: 503 }));
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Ausgaben konnten nicht vollständig geladen werden",
  );
  expect(screen.getByText("Kaffee")).toBeVisible();
  expect(screen.queryAllByText("Ticket")).toHaveLength(expectedCount);
});

test("erfasst 12,34 Euro als 1234 Cent und zeigt die Ausgabe an", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 1,
        name: "Bahnticket",
        amount_cents: 1234,
        paid_on: "2020-12-01",
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: "Bahnticket",
          amount_cents: 1234,
          paid_on: "2020-12-01",
        },
      ],
    });
  vi.stubGlobal("fetch", fetchMock);

  render(<App />);
  await screen.findByText(
    "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
  );
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "  Bahnticket  " },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "12,34" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2020-12-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByText("Bahnticket")).toBeVisible();
  expect(screen.getByRole("listitem")).toHaveTextContent(/12,34\s*€/);
  expect(fetchMock).toHaveBeenCalledWith("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Bahnticket",
      amount_cents: 1234,
      paid_on: "2020-12-01",
    }),
  });
});

test("zeigt die API-Meldung für ein zukünftiges Zahlungsdatum", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({
        detail: [
          {
            loc: ["body", "paid_on"],
            msg: "Value error, Zahlungsdatum darf nicht in der Zukunft liegen.",
          },
        ],
      }),
    });
  vi.stubGlobal("fetch", fetchMock);

  render(<App />);
  await screen.findByText(
    "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
  );
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Ticket" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "1,00" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2099-01-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Zahlungsdatum darf nicht in der Zukunft liegen",
  );
  expect(
    screen.getByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
});

test.each([
  ["  ", "12,34", "2020-12-01", "Bezeichnung"],
  ["Ticket", "0", "2020-12-01", "positiven Betrag"],
  ["Ticket", "-1", "2020-12-01", "positiven Betrag"],
  ["Ticket", "12,345", "2020-12-01", "positiven Betrag"],
  ["Ticket", "90071992547409,92", "2020-12-01", "Betrag ist zu groß"],
  ["Ticket", "12,34", "", "Bitte ein Zahlungsdatum eingeben."],
])(
  "weist ungültige Formulareingaben zurück: %s / %s / %s",
  async (name, amount, paidOn, message) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    await screen.findByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    );

    fireEvent.change(screen.getByLabelText("Bezeichnung"), {
      target: { value: name },
    });
    fireEvent.change(screen.getByLabelText("Betrag (€)"), {
      target: { value: amount },
    });
    fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
      target: { value: paidOn },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  },
);

test("meldet einen fehlgeschlagenen Speicherversuch", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByText(
    "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
  );

  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Ticket" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "1,00" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2020-12-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ausgabe konnte nicht gespeichert werden",
  );
  expect(
    screen.getByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
});

test("sortiert eine nachgetragene Ausgabe sofort nach Zahlungsdatum ein", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: "Neu",
          amount_cents: 100,
          paid_on: "2020-12-03",
          created_at: "2020-12-03T10:00:00Z",
        },
      ],
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 2,
        name: "Alt",
        amount_cents: 100,
        paid_on: "2020-12-01",
        created_at: "2020-12-03T11:00:00Z",
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: "Neu",
          amount_cents: 100,
          paid_on: "2020-12-03",
          created_at: "2020-12-03T10:00:00Z",
        },
        {
          id: 2,
          name: "Alt",
          amount_cents: 100,
          paid_on: "2020-12-01",
          created_at: "2020-12-03T11:00:00Z",
        },
      ],
    });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByText("Neu");

  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Alt" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "1,00" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2020-12-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  await screen.findByText("Alt");
  expect(
    Array.from(
      screen.getByRole("list", { name: "Ausgabenliste" }).children,
    ).map((row) => row.querySelector("span")?.textContent),
  ).toEqual(["Neu", "Alt"]);
});

test("zeigt die betroffene Ausgabe und erhält sie beim Abbrechen", async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => [
      {
        id: 1,
        name: "Bahnticket",
        amount_cents: 1234,
        paid_on: "2020-12-01",
      },
    ],
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  await screen.findByText("Bahnticket");
  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Bahnticket");
  fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("Bahnticket")).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("löscht nach Bestätigung nur die gewählte Ausgabe", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: "Bahnticket",
          amount_cents: 1234,
          paid_on: "2020-12-01",
        },
        { id: 2, name: "Kaffee", amount_cents: 100, paid_on: "2020-12-02" },
      ],
    })
    .mockResolvedValueOnce({ ok: true, status: 204 });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  await screen.findByText("Bahnticket");
  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));

  await waitFor(() =>
    expect(screen.queryByText("Bahnticket")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Kaffee")).toBeVisible();
  expect(fetchMock).toHaveBeenLastCalledWith("/api/expenses/1", {
    method: "DELETE",
  });
});

test("behält eine bestätigte Löschung bei einem überlappenden Listenabruf bei", async () => {
  const ticket = {
    id: 1,
    name: "Bahnticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
    created_at: "2020-12-03T10:00:00+00:00",
  };
  const coffee = { ...ticket, id: 2, name: "Kaffee" };
  let finishRefresh!: (response: Response) => void;
  const refresh = new Promise<Response>((resolve) => {
    finishRefresh = resolve;
  });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json([ticket]))
    .mockResolvedValueOnce(Response.json(coffee, { status: 201 }))
    .mockReturnValueOnce(refresh)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  await screen.findByText("Bahnticket");
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Kaffee" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "12,34" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2020-12-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));
  await waitFor(() =>
    expect(fetchMock).toHaveBeenNthCalledWith(3, "/api/expenses"),
  );

  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  await waitFor(() =>
    expect(screen.queryByText("Bahnticket")).not.toBeInTheDocument(),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(4, "/api/expenses/1", {
    method: "DELETE",
  });

  await act(async () => {
    finishRefresh(Response.json([ticket, coffee]));
  });
  expect(screen.getByText("Kaffee")).toBeVisible();
  expect(screen.queryByText("Bahnticket")).not.toBeInTheDocument();
});

test("erhält die Ausgabe bei einem Löschfehler und ermöglicht den erneuten Versuch", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: "Bahnticket",
          amount_cents: 1234,
          paid_on: "2020-12-01",
        },
      ],
    })
    .mockResolvedValueOnce({ ok: false, status: 500 })
    .mockResolvedValueOnce({ ok: true, status: 204 });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  await screen.findByText("Bahnticket");
  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));

  expect(
    screen.getByRole("button", { name: "Wird gelöscht …" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Abbrechen" })).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ausgabe konnte nicht gelöscht werden",
  );
  expect(screen.getByRole("dialog")).toHaveTextContent("Bahnticket");
  expect(screen.getByText("Bahnticket")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));

  expect(
    await screen.findByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
