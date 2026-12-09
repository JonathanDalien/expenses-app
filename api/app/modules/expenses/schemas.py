from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_serializer


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    amount_cents: int
    paid_on: date
    created_at: datetime = Field(json_schema_extra={"format": "date-time"})

    @field_serializer("created_at", when_used="json")
    def serialize_created_at(self, value: datetime) -> str:
        # Keep the UTC offset used by the original HTTP responses.
        return value.isoformat()
