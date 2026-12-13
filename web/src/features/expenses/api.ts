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
  created_at: string;
  category: { id: number; name: string } | null;
};

export class ExpenseValidationError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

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
        detail?: { msg?: string; loc?: unknown[] }[];
      };
      const first = validation.detail?.[0];
      const message = first?.msg;
      if (typeof message === "string") {
        const field = first?.loc?.[first.loc.length - 1];
        throw new ExpenseValidationError(
          message.replace(/^Value error, /, ""),
          typeof field === "string" ? field : undefined,
        );
      }
    }
    throw error;
  }
}

export async function deleteExpense(id: number): Promise<void> {
  await apiRequest(`/expenses/${id}`, { method: "DELETE" });
}
