import { useEffect, useState, type FormEvent } from "react";

type Expense = {
  id: number;
  name: string;
  amount_cents: number;
  paid_on: string;
  created_at?: string;
};

type ListState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; expenses: Expense[] };

async function fetchExpenses(): Promise<Expense[]> {
  const response = await fetch("/api/expenses");
  if (!response.ok) throw new Error("Abruf fehlgeschlagen");
  return response.json() as Promise<Expense[]>;
}

export function App() {
  const [list, setList] = useState<ListState>({ status: "loading" });
  const [listWarning, setListWarning] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function deleteExpense() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await fetch(`/api/expenses/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Löschen fehlgeschlagen");
      setList((current) => current.status === "ready"
        ? { status: "ready", expenses: current.expenses.filter((expense) => expense.id !== deleteTarget.id) }
        : current);
      setDeleteTarget(null);
    } catch {
      setDeleteError("Ausgabe konnte nicht gelöscht werden. Bitte versuche es erneut.");
    } finally {
      setDeleting(false);
    }
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const match = /^(\d+)(?:,(\d{1,2}))?$/.exec(amount.trim());
    if (!trimmedName) {
      setSaveError("Bitte eine Bezeichnung eingeben.");
      return;
    }
    if (!match) {
      setSaveError("Bitte einen positiven Betrag in Euro und Cent eingeben.");
      return;
    }
    const cents = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
    if (cents <= 0n) {
      setSaveError("Bitte einen positiven Betrag in Euro und Cent eingeben.");
      return;
    }
    if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
      setSaveError("Betrag ist zu groß.");
      return;
    }
    if (!paidOn) {
      setSaveError("Bitte ein Zahlungsdatum eingeben.");
      return;
    }
    setSaveError("");
    setSaving(true);
    let failureMessage = "Ausgabe konnte nicht gespeichert werden. Bitte versuche es erneut.";
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, amount_cents: Number(cents), paid_on: paidOn }),
      });
      if (!response.ok) {
        if (response.status === 422) {
          const error = await response.json() as { detail?: { msg?: string }[] };
          failureMessage = error.detail?.[0]?.msg?.replace(/^Value error, /, "") ?? failureMessage;
        }
        throw new Error("Speichern fehlgeschlagen");
      }
      const created = await response.json() as Expense;
      setName("");
      setAmount("");
      setPaidOn("");
      try {
        setList({ status: "ready", expenses: await fetchExpenses() });
        setListWarning("");
      } catch {
        setList((current) => current.status === "ready"
          ? { status: "ready", expenses: [created, ...current.expenses] }
          : { status: "ready", expenses: [created] });
        setListWarning("Ausgaben konnten nicht vollständig geladen werden. Bitte lade die Seite erneut.");
      }
    } catch {
      setSaveError(failureMessage);
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchExpenses()
      .then((expenses) => {
        if (active) setList({ status: "ready", expenses });
      })
      .catch(() => {
        if (active) setList({ status: "error" });
      });
    return () => { active = false; };
  }, []);

  return (
    <main>
      <h1>Ausgaben</h1>
      <form onSubmit={saveExpense} noValidate>
        <label>Bezeichnung <input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Betrag (€) <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <label>Zahlungsdatum <input type="date" value={paidOn} onChange={(event) => setPaidOn(event.target.value)} /></label>
        <button type="submit" disabled={saving}>{saving ? "Wird gespeichert …" : "Ausgabe anlegen"}</button>
      </form>
      {saveError && <p role="alert">{saveError}</p>}
      {listWarning && <p role="alert">{listWarning}</p>}
      {list.status === "loading" && <p role="status">Ausgaben werden geladen …</p>}
      {list.status === "error" && <p role="alert">Ausgaben konnten nicht geladen werden. Bitte lade die Seite erneut.</p>}
      {list.status === "ready" && list.expenses.length === 0 && (
        <p>Noch keine Ausgaben</p>
      )}
      {list.status === "ready" && list.expenses.length > 0 && (
        <ul aria-label="Ausgabenliste">
          {list.expenses.map((expense) => (
            <li key={expense.id}>
              <span>{expense.name}</span>
              <span>{(BigInt(expense.amount_cents) / 100n).toLocaleString("de-DE")},{(BigInt(expense.amount_cents) % 100n).toString().padStart(2, "0")} €</span>
              <time dateTime={expense.paid_on}>{expense.paid_on}</time>
              <button type="button" aria-label={`${expense.name} löschen`} onClick={() => {
                setDeleteError("");
                setDeleteTarget(expense);
              }}>Löschen</button>
            </li>
          ))}
        </ul>
      )}
      {deleteTarget && (
        <div className="dialog-backdrop">
          <div className="delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <h2 id="delete-title">Ausgabe „{deleteTarget.name}“ löschen?</h2>
            <p>Diese Ausgabe wird dauerhaft gelöscht.</p>
            {deleteError && <p role="alert">{deleteError}</p>}
            <button type="button" disabled={deleting} onClick={() => setDeleteTarget(null)}>Abbrechen</button>
            <button type="button" disabled={deleting} onClick={deleteExpense}>{deleting ? "Wird gelöscht …" : "Endgültig löschen"}</button>
          </div>
        </div>
      )}
    </main>
  );
}
