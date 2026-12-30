from __future__ import annotations

from typing import NotRequired, TypedDict


class OrderItemTypedDict(TypedDict):
    """One cake of an order, and how many of it."""

    cakeId: str

    quantity: int

    message: NotRequired[str]
    """What the shop writes on the box."""
