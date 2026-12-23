import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const categories = [
  { id: 1, name: "Lebensmittel" },
  { id: 2, name: "Wohnen" },
  { id: 3, name: "Mobilität" },
  { id: 4, name: "Freizeit" },
  { id: 5, name: "Gesundheit" },
  { id: 6, name: "Sonstiges" },
];

type FetchLike = (...args: Parameters<typeof fetch>) => unknown;

function stubFetch(expenseFetch: FetchLike, categoryResponse?: () => unknown) {
  const routed = vi.fn((...args: Parameters<typeof fetch>) =>
    args[0] === "/api/categories"
      ? (categoryResponse?.() ?? Response.json(categories))
      : expenseFetch(...args),
  );
  vi.stubGlobal("fetch", routed);
  return routed;
}

async function selectCategory(name = "Mobilität") {
  fireEvent.click(screen.getByRole("combobox", { name: "Kategorie" }));
  fireEvent.click(await screen.findByRole("option", { name }));
}

async function submitTicket() {
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Bezeichnung"), {
    target: { value: "Ticket" },
  });
  fireEvent.change(screen.getByLabelText("Betrag (€)"), {
    target: { value: "12,34" },
  });
  fireEvent.change(screen.getByLabelText("Zahlungsdatum"), {
    target: { value: "2020-12-01" },
  });
  await selectCategory();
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
  stubFetch(vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));

  render(<App />);

  expect(screen.getByRole("status")).toHaveTextContent(
    "Ausgaben werden geladen",
  );
  expect(screen.queryByRole("row", { name: /Summe:/ })).not.toBeInTheDocument();
  expect(
    await screen.findByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByRole("row", { name: /Summe:/ })).not.toBeInTheDocument();
  expect(screen.getByText("Expenses")).toBeVisible();
});

test("verwechselt einen Ladefehler nicht mit einer leeren Liste", async () => {
  stubFetch(vi.fn().mockRejectedValue(new Error("offline")));

  render(<App />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ausgaben konnten nicht geladen werden",
  );
  expect(
    screen.queryByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("row", { name: /Summe:/ })).not.toBeInTheDocument();
});

test("führt die Gesamtsumme nach dem Anlegen und Löschen nach", async () => {
  const ticket = {
    id: 1,
    name: "Bahnticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
  };
  const coffee = { ...ticket, id: 2, name: "Ticket", amount_cents: 300 };
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([ticket]))
      .mockResolvedValueOnce(Response.json(coffee, { status: 201 }))
      .mockResolvedValueOnce(Response.json([coffee, ticket]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 })),
  );
  render(<App />);

  expect(
    await screen.findByRole("row", { name: /Summe:\s*12,34\s*€/ }),
  ).toBeVisible();
  await submitTicket();
  expect(
    await screen.findByRole("row", { name: /Summe:\s*15,34\s*€/ }),
  ).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  expect(
    await screen.findByRole("row", { name: /Summe:\s*3,00\s*€/ }),
  ).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Ticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  expect(
    await screen.findByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("row", { name: /Summe:/ })).not.toBeInTheDocument();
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
  stubFetch(fetchMock);
  render(<App />);

  await screen.findByText(/Ausgaben konnten nicht geladen werden/);
  await submitTicket();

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
    stubFetch(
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
    await submitTicket();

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
        .getAllByRole("row")
        .slice(3)
        .map((row) => row.querySelector("td")?.textContent),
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
  stubFetch(
    vi
      .fn()
      .mockReturnValueOnce(initialLoad.pending)
      .mockResolvedValueOnce(Response.json(created, { status: 201 }))
      .mockResolvedValueOnce(Response.json([created])),
  );
  render(<App />);
  await submitTicket();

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
  stubFetch(fetchMock);
  render(<App />);
  await submitTicket();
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
  stubFetch(fetchMock);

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
  await selectCategory();
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  expect(await screen.findByText("Bahnticket")).toBeVisible();
  expect(screen.getAllByRole("row")[2]).toHaveTextContent(/12,34\s*€/);
  expect(fetchMock).toHaveBeenCalledWith("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Bahnticket",
      amount_cents: 1234,
      paid_on: "2020-12-01",
      category_id: 3,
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
  stubFetch(fetchMock);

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
  await selectCategory();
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

test("zeigt die 422-Meldung zu category_id am Kategoriefeld", async () => {
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(
        Response.json(
          {
            detail: [
              {
                loc: ["body", "category_id"],
                msg: "Value error, Unbekannte Kategorie.",
              },
            ],
          },
          { status: 422 },
        ),
      ),
  );

  render(<App />);
  await submitTicket();

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Unbekannte Kategorie.");
  expect(
    screen.getByRole("combobox", { name: "Kategorie" }),
  ).toHaveAccessibleDescription("Unbekannte Kategorie.");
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
    stubFetch(fetchMock);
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
    await selectCategory();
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
  stubFetch(fetchMock);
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
  await selectCategory();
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
  stubFetch(fetchMock);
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
  await selectCategory();
  fireEvent.click(screen.getByRole("button", { name: "Ausgabe anlegen" }));

  await screen.findByText("Alt");
  expect(
    screen
      .getAllByRole("row")
      .slice(3)
      .map((row) => row.querySelector("td")?.textContent),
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
  stubFetch(fetchMock);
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
  stubFetch(fetchMock);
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
  stubFetch(fetchMock);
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
  await selectCategory();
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
  stubFetch(fetchMock);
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

test("bietet die sechs Kategorien alphabetisch an", async () => {
  stubFetch(vi.fn().mockResolvedValue(Response.json([])));
  render(<App />);

  fireEvent.click(await screen.findByRole("combobox", { name: "Kategorie" }));
  await screen.findByRole("option", { name: "Sonstiges" });

  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual([
    "Freizeit",
    "Gesundheit",
    "Lebensmittel",
    "Mobilität",
    "Sonstiges",
    "Wohnen",
  ]);
});

test("verlangt eine Kategorie und sendet ohne Auswahl keine Speicheranfrage", async () => {
  const expenseFetch = vi.fn().mockResolvedValue(Response.json([]));
  stubFetch(expenseFetch);
  render(<App />);
  await screen.findByText(
    "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
  );
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeEnabled(),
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

  expect(screen.getByRole("alert")).toHaveTextContent(
    "Bitte eine Kategorie auswählen.",
  );
  expect(expenseFetch).toHaveBeenCalledTimes(1);
});

test("zeigt Ladehinweis und Fehler des Kategorienabrufs am Formular", async () => {
  stubFetch(vi.fn().mockResolvedValue(Response.json([])), () =>
    Promise.reject(new Error("offline")),
  );
  render(<App />);

  expect(screen.getByText("Kategorien werden geladen …")).toBeVisible();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Kategorien konnten nicht geladen werden",
  );
});

test("zeigt die Kategorie je Ausgabe oder Ohne Kategorie", async () => {
  const base = { amount_cents: 100, paid_on: "2020-12-01" };
  stubFetch(
    vi.fn().mockResolvedValue(
      Response.json([
        {
          ...base,
          id: 1,
          name: "Brot",
          paid_on: "2020-12-02",
          category: categories[0],
        },
        { ...base, id: 2, name: "Alt", category: null },
      ]),
    ),
  );
  render(<App />);

  await screen.findByText("Brot");
  const rows = screen.getAllByRole("row").slice(3);
  expect(rows[0]).toHaveTextContent("Lebensmittel");
  expect(rows[1]).toHaveTextContent("Ohne Kategorie");
});

test("zeigt den Ladezustand der Kategorien bis zur Antwort und aktiviert dann die Auswahl", async () => {
  const { pending, finish } = deferResponse();
  stubFetch(vi.fn().mockResolvedValue(Response.json([])), () => pending);
  render(<App />);

  expect(screen.getByText("Kategorien werden geladen …")).toBeVisible();
  expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeDisabled();

  await act(async () => {
    finish(Response.json(categories));
  });

  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeEnabled(),
  );
  expect(
    screen.queryByText("Kategorien werden geladen …"),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeEnabled();
});

test("zeigt bei Serverfehler des Kategorienabrufs eine Meldung und sperrt die Auswahl", async () => {
  stubFetch(vi.fn().mockResolvedValue(Response.json([])), () =>
    Response.json({ detail: "boom" }, { status: 500 }),
  );
  render(<App />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Kategorien konnten nicht geladen werden",
  );
  expect(
    screen.queryByText("Kategorien werden geladen …"),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeDisabled();
});

test("hält den Löschdialog während des Löschens trotz Escape und Klick außerhalb offen", async () => {
  let finishDelete!: (response: Response) => void;
  const pendingDelete = new Promise<Response>((resolve) => {
    finishDelete = resolve;
  });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json([
        {
          id: 1,
          name: "Bahnticket",
          amount_cents: 1234,
          paid_on: "2020-12-01",
        },
      ]),
    )
    .mockReturnValueOnce(pendingDelete);
  stubFetch(fetchMock);
  render(<App />);

  await screen.findByText("Bahnticket");
  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));

  const dialog = screen.getByRole("dialog");
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.pointerDown(document.body);
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Wird gelöscht …" }),
  ).toBeDisabled();

  await act(async () => {
    finishDelete(new Response(null, { status: 204 }));
  });
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

test("schließt den Löschdialog mit Escape, wenn kein Löschen läuft", async () => {
  stubFetch(
    vi.fn().mockResolvedValue(
      Response.json([
        {
          id: 1,
          name: "Bahnticket",
          amount_cents: 1234,
          paid_on: "2020-12-01",
        },
      ]),
    ),
  );
  render(<App />);

  await screen.findByText("Bahnticket");
  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

const base = { amount_cents: 100, paid_on: "2020-12-01", created_at: "x" };
const filterExpensesData = [
  {
    ...base,
    id: 1,
    name: "Brot",
    paid_on: "2020-11-04",
    amount_cents: 250,
    category: categories[0],
  },
  {
    ...base,
    id: 2,
    name: "Bus",
    paid_on: "2020-11-03",
    amount_cents: 300,
    category: categories[2],
  },
  {
    ...base,
    id: 3,
    name: "Zug",
    paid_on: "2020-11-02",
    amount_cents: 500,
    category: categories[2],
  },
  {
    ...base,
    id: 4,
    name: "Alt",
    paid_on: "2020-11-01",
    amount_cents: 1000,
    category: null,
  },
];

function renderWithExpenses(categoryResponse?: () => unknown) {
  stubFetch(
    vi.fn().mockImplementation(() => Response.json(filterExpensesData)),
    categoryResponse,
  );
  render(<App />);
}

function tableNames() {
  return screen
    .getAllByRole("row")
    .slice(3)
    .map((row) => row.querySelector("td")?.textContent);
}

const filterTrigger = () =>
  screen.getByRole("combobox", { name: "Kategoriefilter" });

const filterOption = (name: string) =>
  within(screen.getByRole("listbox")).findByRole("option", { name });

async function openFilter() {
  fireEvent.click(
    await screen.findByRole("combobox", { name: "Kategoriefilter" }),
  );
  return screen.findByRole("listbox");
}

function filterOptionNames() {
  return within(screen.getByRole("listbox"))
    .getAllByRole("option")
    .map((option) => option.textContent);
}

async function chooseFilter(name: string) {
  await openFilter();
  fireEvent.click(
    await within(screen.getByRole("listbox")).findByRole("option", { name }),
  );
}

test("bietet im Kategoriefilter alle Optionen an und startet mit Alle Kategorien", async () => {
  renderWithExpenses();

  await openFilter();
  await filterOption("Sonstiges");

  expect(filterOptionNames()).toEqual([
    "Alle Kategorien",
    "Freizeit",
    "Gesundheit",
    "Lebensmittel",
    "Mobilität",
    "Sonstiges",
    "Wohnen",
    "Ohne Kategorie",
  ]);
  expect(filterTrigger()).toHaveTextContent("Alle Kategorien");
});

test("filtert nach gewählter Kategorie mit passender Summe und Anzahl", async () => {
  renderWithExpenses();
  await screen.findByRole("combobox", { name: "Kategoriefilter" });
  await openFilter();
  await filterOption("Mobilität");
  fireEvent.click(await filterOption("Mobilität"));

  expect(tableNames()).toEqual(["Bus", "Zug"]);
  expect(screen.getByRole("row", { name: /Summe:\s*8,00\s*€/ })).toBeVisible();
  expect(screen.getByText("2 Ausgaben")).toBeVisible();
});

test("filtert bei Ohne Kategorie nur Ausgaben ohne Kategorie", async () => {
  renderWithExpenses();

  await chooseFilter("Ohne Kategorie");

  expect(tableNames()).toEqual(["Alt"]);
  expect(screen.getByRole("row", { name: /Summe:\s*10,00\s*€/ })).toBeVisible();
  expect(screen.getByText("1 Ausgabe")).toBeVisible();
});

test("zeigt bei Alle Kategorien wieder alle Ausgaben", async () => {
  renderWithExpenses();
  await openFilter();
  await filterOption("Mobilität");
  fireEvent.click(await filterOption("Mobilität"));
  await chooseFilter("Alle Kategorien");

  expect(tableNames()).toEqual(["Brot", "Bus", "Zug", "Alt"]);
  expect(screen.getByRole("row", { name: /Summe:\s*20,50\s*€/ })).toBeVisible();
  expect(screen.getByText("4 Ausgaben")).toBeVisible();
});

test("zeigt den Filter beim Laden der Kategorien mit zwei Optionen und Hinweis", async () => {
  const { pending, finish } = deferResponse();
  renderWithExpenses(() => pending);

  await openFilter();
  expect(filterOptionNames()).toEqual(["Alle Kategorien", "Ohne Kategorie"]);
  expect(screen.getAllByText("Kategorien werden geladen …")).toHaveLength(2);

  await act(async () => {
    finish(Response.json(categories));
  });

  await filterOption("Sonstiges");
  expect(filterOptionNames()).toHaveLength(8);
});

test("lässt den Filter bei Kategorienfehler mit zwei Optionen bedienbar", async () => {
  renderWithExpenses(() => Response.json({ detail: "boom" }, { status: 500 }));

  await screen.findByRole("alert");
  await openFilter();
  expect(filterOptionNames()).toEqual(["Alle Kategorien", "Ohne Kategorie"]);

  fireEvent.click(await filterOption("Ohne Kategorie"));

  expect(tableNames()).toEqual(["Alt"]);
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Kategorien konnten nicht geladen werden",
  );
});

test.each([
  ["beim Laden", () => new Promise<Response>(() => {})],
  ["bei Ladefehler", () => Promise.reject(new Error("offline"))],
  ["ohne Ausgaben", () => Promise.resolve(Response.json([]))],
])("zeigt %s keinen Kategoriefilter", async (_, expenseResponse) => {
  stubFetch(vi.fn().mockImplementation(expenseResponse));
  render(<App />);

  if (_ === "beim Laden") {
    expect(screen.getByRole("status")).toHaveTextContent(
      "Ausgaben werden geladen",
    );
  } else if (_ === "bei Ladefehler") {
    await screen.findByText(/Ausgaben konnten nicht geladen werden/);
  } else {
    await screen.findByText(/Noch keine Ausgaben/);
  }
  expect(screen.queryByLabelText("Kategoriefilter")).not.toBeInTheDocument();
});

test("hält die Filterwahl flüchtig und schreibt sie nicht in URL oder Storage", async () => {
  renderWithExpenses();
  await openFilter();
  await filterOption("Mobilität");
  const url = window.location.href;
  const setItem = vi.spyOn(Storage.prototype, "setItem");

  fireEvent.click(await filterOption("Mobilität"));

  expect(window.location.href).toBe(url);
  expect(setItem).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);

  cleanup();
  render(<App />);
  expect(
    await screen.findByRole("combobox", { name: "Kategoriefilter" }),
  ).toHaveTextContent("Alle Kategorien");
  setItem.mockRestore();
});

function stubExpenses(initial: unknown[]) {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(initial))
    .mockResolvedValue(new Response(null, { status: 204 }));
  stubFetch(fetchMock);
  render(<App />);
  return fetchMock;
}

async function deleteExpense(name: string) {
  fireEvent.click(screen.getByRole("button", { name: `${name} löschen` }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

test("zeigt bei Ausgaben ohne Treffer Kopfzeile, Hinweis und bedienbaren Filter", async () => {
  stubExpenses([filterExpensesData[0]]);
  await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  await chooseFilter("Mobilität");

  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
  expect(screen.getByText("0 Ausgaben")).toBeVisible();
  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.queryByText(/Noch keine Ausgaben/)).not.toBeInTheDocument();
  await chooseFilter("Lebensmittel");
  expect(screen.getByRole("row", { name: /Summe:\s*2,50\s*€/ })).toBeVisible();
  expect(screen.getByText("Brot")).toBeVisible();
});

test("löscht im gefilterten Zustand, erhält den Filter und aktualisiert Summe und Anzahl", async () => {
  const fetchMock = stubExpenses(filterExpensesData);
  const filter = await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  await chooseFilter("Mobilität");
  expect(screen.getByRole("row", { name: /Summe:\s*8,00\s*€/ })).toBeVisible();

  await deleteExpense("Bus");

  expect(tableNames()).toEqual(["Zug"]);
  expect(screen.getByRole("row", { name: /Summe:\s*5,00\s*€/ })).toBeVisible();
  expect(screen.getByText("1 Ausgabe")).toBeVisible();
  expect(filter).toHaveTextContent("Mobilität");
  expect(fetchMock).toHaveBeenLastCalledWith("/api/expenses/2", {
    method: "DELETE",
  });
});

test("behält Ohne Kategorie nach Löschen der letzten Altausgabe mit Leerzustand", async () => {
  stubExpenses(filterExpensesData);
  const filter = await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  await chooseFilter("Ohne Kategorie");

  await deleteExpense("Alt");

  expect(filter).toHaveTextContent("Ohne Kategorie");
  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
  expect(screen.getByText("0 Ausgaben")).toBeVisible();
  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeVisible();
});

test("zeigt nach Löschen der letzten Ausgabe überhaupt nur den Leerzustand ohne Filter", async () => {
  stubExpenses([filterExpensesData[3]]);
  await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  await chooseFilter("Ohne Kategorie");

  await deleteExpense("Alt");

  expect(
    screen.getByText(
      "Noch keine Ausgaben. Erfasse deine erste Ausgabe im Formular.",
    ),
  ).toBeVisible();
  expect(screen.queryByLabelText("Kategoriefilter")).not.toBeInTheDocument();
  expect(
    screen.queryByText("Keine Ausgaben in dieser Auswahl."),
  ).not.toBeInTheDocument();
});

const savedTicket = {
  ...base,
  id: 5,
  name: "Ticket",
  amount_cents: 1234,
  paid_on: "2020-12-01",
  category: categories[2],
};

async function filterByMobilitaet() {
  const filter = await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  await chooseFilter("Mobilität");
  expect(filter).toHaveTextContent("Mobilität");
  return filter;
}

test("setzt den Filter nach erfolgreichem Speichern zurück und zeigt die neue Ausgabe mit Gesamtsumme", async () => {
  const refresh = deferResponse();
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(filterExpensesData))
      .mockResolvedValueOnce(Response.json(savedTicket, { status: 201 }))
      .mockReturnValueOnce(refresh.pending),
  );
  render(<App />);
  const filter = await filterByMobilitaet();

  await submitTicket();

  await waitFor(() => expect(filter).toHaveTextContent("Alle Kategorien"));
  await act(async () => {
    refresh.finish(Response.json([savedTicket, ...filterExpensesData]));
  });
  expect(tableNames()).toEqual(["Ticket", "Brot", "Bus", "Zug", "Alt"]);
  expect(screen.getByRole("row", { name: /Summe:\s*32,84\s*€/ })).toBeVisible();
  expect(screen.getByText("5 Ausgaben")).toBeVisible();
});

test("setzt den Filter auch zurück, wenn das Neuladen nach dem Speichern fehlschlägt", async () => {
  const refresh = deferResponse();
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(filterExpensesData))
      .mockResolvedValueOnce(Response.json(savedTicket, { status: 201 }))
      .mockReturnValueOnce(refresh.pending),
  );
  render(<App />);
  const filter = await filterByMobilitaet();

  await submitTicket();
  await waitFor(() => expect(filter).toHaveTextContent("Alle Kategorien"));
  await act(async () => {
    refresh.finish(new Response(null, { status: 503 }));
  });

  expect(filter).toHaveTextContent("Alle Kategorien");
  expect(tableNames()).toEqual(["Ticket", "Brot", "Bus", "Zug", "Alt"]);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Ausgaben konnten nicht vollständig geladen werden. Bitte lade die Seite erneut.",
  );
});

test.each([
  [
    "Validierungsfehler",
    Response.json(
      {
        detail: [
          {
            loc: ["body", "paid_on"],
            msg: "Value error, Zahlungsdatum darf nicht in der Zukunft liegen.",
          },
        ],
      },
      { status: 422 },
    ),
    "Zahlungsdatum darf nicht in der Zukunft liegen.",
  ],
  [
    "Serverfehler",
    Response.json({ detail: "boom" }, { status: 500 }),
    "Ausgabe konnte nicht gespeichert werden",
  ],
])(
  "lässt den Filter bei %s beim Speichern unverändert",
  async (_, failure, message) => {
    stubFetch(
      vi
        .fn()
        .mockResolvedValueOnce(Response.json(filterExpensesData))
        .mockResolvedValueOnce(failure),
    );
    render(<App />);
    const filter = await filterByMobilitaet();

    await submitTicket();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(filter).toHaveTextContent("Mobilität");
    expect(tableNames()).toEqual(["Bus", "Zug"]);
  },
);

const searchField = () => screen.getByLabelText("Ausgaben durchsuchen");

async function searchFor(query: string) {
  await screen.findByRole("combobox", { name: "Kategoriefilter" });
  fireEvent.change(searchField(), { target: { value: query } });
}

test("setzt Suchfeld und Kategoriefilter nach erfolgreichem Speichern zurück und zeigt die neue Ausgabe", async () => {
  const refresh = deferResponse();
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(filterExpensesData))
      .mockResolvedValueOnce(Response.json(savedTicket, { status: 201 }))
      .mockReturnValueOnce(refresh.pending),
  );
  render(<App />);
  const filter = await filterByMobilitaet();
  await searchFor("bus");
  expect(tableNames()).toEqual(["Bus"]);

  await submitTicket();

  await waitFor(() => expect(filter).toHaveTextContent("Alle Kategorien"));
  expect(searchField()).toHaveValue("");
  await act(async () => {
    refresh.finish(Response.json([savedTicket, ...filterExpensesData]));
  });
  expect(tableNames()).toEqual(["Ticket", "Brot", "Bus", "Zug", "Alt"]);
  expect(screen.getByRole("row", { name: /Summe:\s*32,84\s*€/ })).toBeVisible();
  expect(screen.getByText("5 Ausgaben")).toBeVisible();
});

test("behält den Suchbegriff und die gefilterte Liste nach fehlgeschlagenem Speichern", async () => {
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(filterExpensesData))
      .mockResolvedValueOnce(
        Response.json({ detail: "boom" }, { status: 500 }),
      ),
  );
  render(<App />);
  await searchFor("bus");

  await submitTicket();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ausgabe konnte nicht gespeichert werden",
  );
  expect(searchField()).toHaveValue("bus");
  expect(tableNames()).toEqual(["Bus"]);
});

test("behält den Suchbegriff nach dem Löschen und zeigt nach dem letzten Treffer den Hinweis", async () => {
  stubExpenses(filterExpensesData);
  await searchFor("u");
  expect(tableNames()).toEqual(["Bus", "Zug"]);

  await deleteExpense("Bus");

  expect(searchField()).toHaveValue("u");
  expect(tableNames()).toEqual(["Zug"]);

  await deleteExpense("Zug");

  expect(searchField()).toHaveValue("u");
  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeVisible();
  expect(screen.queryByRole("row", { name: /Summe:/ })).toBeNull();
  expect(screen.getByText("0 Ausgaben")).toBeVisible();
});

const sortData = [
  {
    ...base,
    id: 1,
    name: "Miete",
    amount_cents: 90000,
    paid_on: "2020-11-01",
    category: categories[1],
  },
  {
    ...base,
    id: 2,
    name: "Bus",
    amount_cents: 300,
    paid_on: "2020-12-05",
    category: categories[2],
  },
  {
    ...base,
    id: 3,
    name: "Zug",
    amount_cents: 5000,
    paid_on: "2020-12-03",
    category: categories[2],
  },
  {
    ...base,
    id: 4,
    name: "Brot",
    amount_cents: 250,
    paid_on: "2020-12-01",
    category: categories[0],
  },
];

const sortGroup = () => screen.getByRole("group", { name: "Sortierung" });
const sortButton = (name: string) =>
  within(sortGroup()).getByRole("button", { name });

async function renderSortable() {
  const fetchMock = stubFetch(
    vi.fn().mockImplementation(() => Response.json(sortData)),
  );
  render(<App />);
  await screen.findByRole("group", { name: "Sortierung" });
  return fetchMock;
}

test("zeigt nach dem Laden „Neueste zuerst“ aktiv in dieser Reihenfolge", async () => {
  await renderSortable();

  expect(sortButton("Neueste zuerst")).toHaveAttribute("aria-pressed", "true");
  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  expect(tableNames()).toEqual(["Bus", "Zug", "Brot", "Miete"]);
});

test("schaltet die Sortierung in beide Richtungen ohne Request um", async () => {
  const fetchMock = await renderSortable();
  const callsBefore = fetchMock.mock.calls.length;

  fireEvent.click(sortButton("Höchster Betrag zuerst"));

  expect(tableNames()).toEqual(["Miete", "Zug", "Bus", "Brot"]);
  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(sortButton("Neueste zuerst")).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  fireEvent.click(sortButton("Neueste zuerst"));

  expect(tableNames()).toEqual(["Bus", "Zug", "Brot", "Miete"]);
  expect(sortButton("Neueste zuerst")).toHaveAttribute("aria-pressed", "true");
  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.length).toBe(callsBefore);
});

test("ordnet mit Kategoriefilter und Suche genau die sichtbaren Ausgaben", async () => {
  await renderSortable();
  await chooseFilter("Mobilität");
  fireEvent.click(sortButton("Höchster Betrag zuerst"));

  expect(tableNames()).toEqual(["Zug", "Bus"]);

  await chooseFilter("Alle Kategorien");
  fireEvent.change(searchField(), { target: { value: "u" } });

  expect(tableNames()).toEqual(["Zug", "Bus"]);

  fireEvent.change(searchField(), { target: { value: "zug" } });

  expect(tableNames()).toEqual(["Zug"]);
});

test("lässt Gesamtsumme und Anzahl beim Umschalten unverändert", async () => {
  await renderSortable();
  expect(
    screen.getByRole("row", { name: /Summe:\s*955,50\s*€/ }),
  ).toBeVisible();
  expect(screen.getByText("4 Ausgaben")).toBeVisible();

  fireEvent.click(sortButton("Höchster Betrag zuerst"));

  expect(
    screen.getByRole("row", { name: /Summe:\s*955,50\s*€/ }),
  ).toBeVisible();
  expect(screen.getByText("4 Ausgaben")).toBeVisible();
});

test("zeigt die Gruppe „Sortierung“ weder beim Laden noch bei Ladefehler noch bei leerer Liste", async () => {
  const pending = deferResponse();
  stubFetch(vi.fn().mockReturnValue(pending.pending));
  render(<App />);

  expect(screen.getByRole("status")).toHaveTextContent(
    "Ausgaben werden geladen",
  );
  expect(
    screen.queryByRole("group", { name: "Sortierung" }),
  ).not.toBeInTheDocument();
  cleanup();

  stubFetch(vi.fn().mockRejectedValue(new Error("offline")));
  render(<App />);
  await screen.findByText(/Ausgaben konnten nicht geladen werden/);
  expect(
    screen.queryByRole("group", { name: "Sortierung" }),
  ).not.toBeInTheDocument();
  cleanup();

  stubFetch(vi.fn().mockResolvedValue(Response.json([])));
  render(<App />);
  await screen.findByText(/Noch keine Ausgaben/);
  expect(
    screen.queryByRole("group", { name: "Sortierung" }),
  ).not.toBeInTheDocument();
});

test("lässt die Gruppe „Sortierung“ bei leerer Auswahl sichtbar und bedienbar", async () => {
  await renderSortable();
  fireEvent.change(searchField(), { target: { value: "gibtesnicht" } });

  expect(screen.getByText("Keine Ausgaben in dieser Auswahl.")).toBeVisible();
  expect(sortGroup()).toBeVisible();

  fireEvent.click(sortButton("Höchster Betrag zuerst"));

  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.change(searchField(), { target: { value: "" } });
  expect(tableNames()).toEqual(["Miete", "Zug", "Bus", "Brot"]);
});

test("macht Gruppe und Buttons per Rolle und Name auffindbar und per Tastatur erreichbar", async () => {
  await renderSortable();

  const buttons = within(sortGroup()).getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual([
    "Neueste zuerst",
    "Höchster Betrag zuerst",
  ]);
  for (const button of buttons) {
    expect(button).toHaveProperty("tagName", "BUTTON");
    expect(button).toHaveProperty("type", "button");
    expect(button).not.toHaveAttribute("tabindex", "-1");
    button.focus();
    expect(button).toHaveFocus();
  }
});

const sortedAfterSave = ["Miete", "Zug", "Ticket", "Bus", "Brot"];

function stubSaveWithRefresh(refresh: Promise<Response>) {
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(sortData))
      .mockResolvedValueOnce(Response.json(savedTicket, { status: 201 }))
      .mockReturnValueOnce(refresh),
  );
  render(<App />);
}

async function sortByAmountAndFilter() {
  const filter = await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  fireEvent.click(sortButton("Höchster Betrag zuerst"));
  await chooseFilter("Mobilität");
  fireEvent.change(searchField(), { target: { value: "u" } });
  expect(tableNames()).toEqual(["Zug", "Bus"]);
  return filter;
}

test("behält nach dem Speichern die Sortierung und stellt die neue Ausgabe sortiert ein", async () => {
  const refresh = deferResponse();
  stubSaveWithRefresh(refresh.pending);
  await sortByAmountAndFilter();

  await submitTicket();

  await waitFor(() => expect(searchField()).toHaveValue(""));
  await act(async () => {
    refresh.finish(Response.json([savedTicket, ...sortData]));
  });
  expect(tableNames()).toEqual(sortedAfterSave);
  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(sortButton("Neueste zuerst")).toHaveAttribute("aria-pressed", "false");
});

test("setzt nach dem Speichern bei aktiver Sortierung Kategoriefilter und Suche zurück", async () => {
  const refresh = deferResponse();
  stubSaveWithRefresh(refresh.pending);
  const filter = await sortByAmountAndFilter();

  await submitTicket();

  await waitFor(() => expect(filter).toHaveTextContent("Alle Kategorien"));
  expect(searchField()).toHaveValue("");
  await act(async () => {
    refresh.finish(Response.json([savedTicket, ...sortData]));
  });
  expect(filter).toHaveTextContent("Alle Kategorien");
  expect(searchField()).toHaveValue("");
  expect(tableNames()).toHaveLength(5);
});

test("behält bei fehlgeschlagenem Nachladen die Sortierung und zeigt die lokale Ausgabe sortiert mit Warnung", async () => {
  const refresh = deferResponse();
  stubSaveWithRefresh(refresh.pending);
  await sortByAmountAndFilter();

  await submitTicket();
  await waitFor(() => expect(searchField()).toHaveValue(""));
  await act(async () => {
    refresh.finish(new Response(null, { status: 503 }));
  });

  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(tableNames()).toEqual(sortedAfterSave);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Ausgaben konnten nicht vollständig geladen werden. Bitte lade die Seite erneut.",
  );
});

test("behält nach bestätigtem Löschen Sortierung, Filter und Suche und zeigt die Liste sortiert", async () => {
  stubExpenses([
    ...sortData,
    {
      ...base,
      id: 6,
      name: "Bus2",
      amount_cents: 700,
      paid_on: "2020-12-05",
      category: categories[2],
    },
  ]);
  const filter = await screen.findByRole("combobox", {
    name: "Kategoriefilter",
  });
  fireEvent.click(sortButton("Höchster Betrag zuerst"));
  await chooseFilter("Mobilität");
  fireEvent.change(searchField(), { target: { value: "u" } });
  expect(tableNames()).toEqual(["Zug", "Bus2", "Bus"]);

  await deleteExpense("Bus2");

  expect(tableNames()).toEqual(["Zug", "Bus"]);
  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(filter).toHaveTextContent("Mobilität");
  expect(searchField()).toHaveValue("u");
});

test("hält die Sortierung flüchtig und schreibt sie nicht in URL oder Storage", async () => {
  await renderSortable();
  const url = window.location.href;
  const setItem = vi.spyOn(Storage.prototype, "setItem");
  const pushState = vi.spyOn(window.history, "pushState");
  const replaceState = vi.spyOn(window.history, "replaceState");

  fireEvent.click(sortButton("Höchster Betrag zuerst"));

  expect(sortButton("Höchster Betrag zuerst")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(window.location.href).toBe(url);
  expect(setItem).not.toHaveBeenCalled();
  expect(pushState).not.toHaveBeenCalled();
  expect(replaceState).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);

  cleanup();
  render(<App />);
  await screen.findByRole("group", { name: "Sortierung" });
  expect(sortButton("Neueste zuerst")).toHaveAttribute("aria-pressed", "true");
  expect(tableNames()).toEqual(["Bus", "Zug", "Brot", "Miete"]);
  setItem.mockRestore();
  pushState.mockRestore();
  replaceState.mockRestore();
});

const averageRow = (value: RegExp) =>
  screen.getByRole("row", {
    name: new RegExp(`Durchschnitt:\\s*${value.source}`),
  });

test("passt den Durchschnitt bei Kategoriefilter und Suche an Summe und Anzahl an", async () => {
  renderWithExpenses();
  await screen.findByRole("combobox", { name: "Kategoriefilter" });
  expect(averageRow(/5,13\s*€/)).toBeVisible();

  await chooseFilter("Mobilität");
  expect(screen.getByRole("row", { name: /Summe:\s*8,00\s*€/ })).toBeVisible();
  expect(averageRow(/4,00\s*€/)).toBeVisible();

  fireEvent.change(searchField(), { target: { value: "zug" } });
  expect(averageRow(/5,00\s*€/)).toBeVisible();

  fireEvent.change(searchField(), { target: { value: "" } });
  await chooseFilter("Alle Kategorien");
  fireEvent.change(searchField(), { target: { value: "br" } });
  expect(averageRow(/2,50\s*€/)).toBeVisible();

  fireEvent.change(searchField(), { target: { value: "gibtsnicht" } });
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
});

test("zeigt nach Anlegen und Löschen den neuen Durchschnitt", async () => {
  const ticket = {
    id: 1,
    name: "Bahnticket",
    amount_cents: 1234,
    paid_on: "2020-12-01",
  };
  const coffee = { ...ticket, id: 2, name: "Ticket", amount_cents: 300 };
  stubFetch(
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([ticket]))
      .mockResolvedValueOnce(Response.json(coffee, { status: 201 }))
      .mockResolvedValueOnce(Response.json([coffee, ticket]))
      .mockResolvedValueOnce(new Response(null, { status: 204 })),
  );
  render(<App />);

  expect(
    await screen.findByRole("row", { name: /Durchschnitt:\s*12,34\s*€/ }),
  ).toBeVisible();
  await submitTicket();
  expect(
    await screen.findByRole("row", { name: /Durchschnitt:\s*7,67\s*€/ }),
  ).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Bahnticket löschen" }));
  fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
  expect(
    await screen.findByRole("row", { name: /Durchschnitt:\s*3,00\s*€/ }),
  ).toBeVisible();
});

test("ändert den Durchschnitt nicht durch die Sortierung", async () => {
  await renderSortable();
  const before = averageRow(/238,88\s*€/).textContent;

  fireEvent.click(sortButton("Höchster Betrag zuerst"));

  expect(averageRow(/238,88\s*€/).textContent).toBe(before);
});

test("zeigt im Ladezustand und beim Ladefehler keine Durchschnittszeile", async () => {
  const { pending } = deferResponse();
  stubFetch(() => pending);
  const { unmount } = render(<App />);
  expect(screen.getByRole("status")).toBeVisible();
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
  unmount();

  stubFetch(vi.fn().mockRejectedValue(new Error("offline")));
  render(<App />);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByRole("row", { name: /Durchschnitt:/ })).toBeNull();
});
