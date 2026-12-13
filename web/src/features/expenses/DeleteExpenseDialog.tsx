import { useState } from "react";
import { Alert } from "../../shared/ui/alert";
import { Button } from "../../shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "../../shared/ui/dialog";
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

  function preventWhileDeleting(event: Event) {
    if (deleting) event.preventDefault();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !deleting) onClose();
      }}
    >
      <DialogContent
        onEscapeKeyDown={preventWhileDeleting}
        onPointerDownOutside={preventWhileDeleting}
        onInteractOutside={preventWhileDeleting}
      >
        <DialogTitle>Ausgabe „{expense.name}“ löschen?</DialogTitle>
        <DialogDescription>
          Diese Ausgabe wird dauerhaft gelöscht.
        </DialogDescription>
        {error && (
          <Alert variant="destructive" role="alert">
            {error}
          </Alert>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="default"
            disabled={deleting}
            onClick={onClose}
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={deleting}
            onClick={confirmDeletion}
          >
            {deleting ? "Wird gelöscht …" : "Endgültig löschen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
