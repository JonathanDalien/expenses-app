from fastapi import FastAPI

from app.modules.expenses.router import router as expenses_router

app = FastAPI()
app.include_router(expenses_router)
