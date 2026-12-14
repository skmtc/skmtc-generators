from __future__ import annotations

from .._models import BaseModel
from .money import Money


class PatchApiCakesCakeIdBody(BaseModel):
    name: str | None = None

    price: Money | None = None

    vegan: bool | None = None

