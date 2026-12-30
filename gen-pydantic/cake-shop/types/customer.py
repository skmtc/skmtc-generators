from __future__ import annotations

from datetime import date
from pydantic import Field
from uuid import UUID

from .._models import BaseModel


class Customer(BaseModel):
    """How to reach a person."""

    email: str

    phone: str | None = None

    id: UUID | None = None

    name: str

    birthday: date | None = None

    loyalty_points: int | None = Field(
        default=None,
        validation_alias="loyaltyPoints",
        serialization_alias="loyaltyPoints",
    )
