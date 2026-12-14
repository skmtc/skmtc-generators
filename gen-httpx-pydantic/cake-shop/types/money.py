from __future__ import annotations

from .._models import BaseModel
from .money_properties_currency import MoneyPropertiesCurrency


class Money(BaseModel):
    """An amount of money."""
    amount: int
    """The amount in the smallest unit of the currency."""
    currency: MoneyPropertiesCurrency

