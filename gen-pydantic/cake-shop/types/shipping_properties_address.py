from __future__ import annotations

from .._models import BaseModel


class ShippingPropertiesAddress(BaseModel):
    line1: str

    line2: str | None = None

    city: str

    postcode: str

    country: str

