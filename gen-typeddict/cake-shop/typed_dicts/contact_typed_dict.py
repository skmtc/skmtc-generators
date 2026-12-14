from __future__ import annotations

from typing import NotRequired, TypedDict


class ContactTypedDict(TypedDict):
    """How to reach a person."""
    email: str

    phone: NotRequired[str]

