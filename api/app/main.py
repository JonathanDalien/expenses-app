import psycopg
from fastapi import FastAPI, HTTPException, Response

from app.core.config import get_settings
from app.modules.expenses.router import router as expenses_router

app = FastAPI()
app.include_router(expenses_router)


@app.delete("/api/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: int):
    with psycopg.connect(get_settings().require_database_url()) as connection:
        deleted = connection.execute(
            "DELETE FROM expenses WHERE id = %s RETURNING id", (expense_id,)
        ).fetchone()
        if deleted is None:
            raise HTTPException(status_code=404, detail="Ausgabe nicht gefunden.")
    return Response(status_code=204)
