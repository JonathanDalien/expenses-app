from datetime import date, datetime
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StrictInt,
    field_serializer,
)

from .service import (
    validate_amount_range,
    validate_name,
    validate_payment_date,
    validate_whole_cents,
)


class NewExpense(BaseModel):
    name: Annotated[str, AfterValidator(validate_name)]
    amount_cents: Annotated[
        StrictInt,
        BeforeValidator(validate_whole_cents),
        AfterValidator(validate_amount_range),
    ]
    paid_on: Annotated[date, AfterValidator(validate_payment_date)]
    category_id: StrictInt


class ExpenseCategoryResponse(BaseModel):
    id: int
    name: str


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    amount_cents: int
    paid_on: date
    created_at: datetime = Field(json_schema_extra={"format": "date-time"})
    category: ExpenseCategoryResponse | None

    @field_serializer("created_at", when_used="json")
    def serialize_created_at(self, value: datetime) -> str:
        # Keep the UTC offset used by the original HTTP responses.
        return value.isoformat()
