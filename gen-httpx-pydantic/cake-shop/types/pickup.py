from __future__ import annotations

from datetime import datetime
from pydantic import Field

from .._models import BaseModel


class Pickup(BaseModel):
    """The customer comes to the shop for the order."""

    pickup_at: datetime = Field(
        validation_alias="pickupAt", serialization_alias="pickupAt"
    )
