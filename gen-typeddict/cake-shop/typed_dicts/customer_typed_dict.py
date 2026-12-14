from __future__ import annotations

from typing import NotRequired, TypedDict


class CustomerTypedDict(TypedDict):
    """How to reach a person."""
    email: str

    phone: NotRequired[str]

    id: NotRequired[str]

    name: str

    birthday: NotRequired[str]

    loyaltyPoints: NotRequired[int]

