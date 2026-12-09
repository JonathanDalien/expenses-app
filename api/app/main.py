from fastapi import FastAPI

from app.modules.expenses import expenses_router

app = FastAPI()
app.include_router(expenses_router)
