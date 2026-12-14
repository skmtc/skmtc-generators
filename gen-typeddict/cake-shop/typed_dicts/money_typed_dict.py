from __future__ import annotations

from typing import TypedDict

from .money_properties_currency_typed_dict import MoneyPropertiesCurrencyTypedDict


class MoneyTypedDict(TypedDict):
    """An amount of money."""
    amount: int
    """The amount in the smallest unit of the currency."""
    currency: MoneyPropertiesCurrencyTypedDict

