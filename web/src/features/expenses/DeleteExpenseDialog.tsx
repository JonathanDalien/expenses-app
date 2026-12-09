import { useState } from "react";
import type { Expense } from "./api";

type Props = {
  expense: Expense;
  onClose: () => void;
  onDelete: (id: number) => Promise<void>;
};

export function DeleteExpenseDialog({ expense, onClose, onDelete }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirmDeletion() {
    setDeleting(true);
    setError("");
    try {
      await onDelete(expense.id);
      onClose();
    } catch {
      setError(
        "Ausgabe konnte nicht gelöscht werden. Bitte versuche es erneut.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="dialog-backdrop">
      <div
        className="delete-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
      >
        <h2 id="delete-title">Ausgabe „{expense.name}“ löschen?</h2>
        <p>Diese Ausgabe wird dauerhaft gelöscht.</p>
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={deleting} onClick={onClose}>
          Abbrechen
        </button>
        <button type="button" disabled={deleting} onClick={confirmDeletion}>
          {deleting ? "Wird gelöscht …" : "Endgültig löschen"}
        </button>
      </div>
    </div>
  );
}
