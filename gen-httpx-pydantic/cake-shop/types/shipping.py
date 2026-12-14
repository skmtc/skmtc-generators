from __future__ import annotations

from .._models import BaseModel
from .shipping_properties_address import ShippingPropertiesAddress


class Shipping(BaseModel):
    """The shop sends the order to an address."""
    address: ShippingPropertiesAddress

    courier: str | None = None

