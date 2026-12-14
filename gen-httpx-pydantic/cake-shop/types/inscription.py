from __future__ import annotations

from typing import Literal

from .._models import BaseModel


class Inscription(BaseModel):
    """Words on top of a cake."""
    kind: Literal["inscription"]

    text: str

