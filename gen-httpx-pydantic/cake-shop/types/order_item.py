from __future__ import annotations

from pydantic import Field
from uuid import UUID

from .._models import BaseModel


class OrderItem(BaseModel):
    """One cake of an order, and how many of it."""

    cake_id: UUID = Field(validation_alias="cakeId", serialization_alias="cakeId")

    quantity: int

    message: str | None = None
    """What the shop writes on the box."""
