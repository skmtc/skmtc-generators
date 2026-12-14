from __future__ import annotations

from .._models import BaseModel


class Contact(BaseModel):
    """How to reach a person."""
    email: str

    phone: str | None = None

