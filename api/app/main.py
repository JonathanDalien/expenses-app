from fastapi import FastAPI

from app.modules.categories import categories_router
from app.modules.expenses import expenses_router

app = FastAPI()
app.include_router(categories_router)
app.include_router(expenses_router)
