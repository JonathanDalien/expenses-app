import { ApiError, apiRequest, apiRequestJson } from "../../shared/api/http";

export type NewExpense = {
  name: string;
  amount_cents: number;
  paid_on: string;
  category_id: number;
};

export type Expense = {
  id: number;
  name: string;
  amount_cents: number;
  paid_on: string;
  category: { id: number; name: string } | null;
  created_at: string;
};

export class ExpenseValidationError extends Error {}

export async function fetchExpenses(): Promise<Expense[]> {
  return apiRequestJson<Expense[]>("/expenses");
}

export async function createExpense(expense: NewExpense): Promise<Expense> {
  try {
    return await apiRequestJson<Expense>("/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(expense),
    });
  } catch (error) {
    if (error instanceof ApiError && error.response.status === 422) {
      const validation = (await error.response.json()) as {
        detail?: { msg?: string }[];
      };
      const message = validation.detail?.[0]?.msg;
      if (typeof message === "string") {
        throw new ExpenseValidationError(message.replace(/^Value error, /, ""));
      }
    }
    throw error;
  }
}

export async function deleteExpense(id: number): Promise<void> {
  await apiRequest(`/expenses/${id}`, { method: "DELETE" });
}
