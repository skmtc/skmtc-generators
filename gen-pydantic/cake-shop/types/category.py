from __future__ import annotations

from .._models import BaseModel


class Category(BaseModel):
    """A category of cakes. A category can have categories in it."""
    name: str

    children: list[Category] | None = None

