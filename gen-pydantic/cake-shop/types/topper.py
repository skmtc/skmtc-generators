from __future__ import annotations

from typing import Literal

from .._models import BaseModel


class Topper(BaseModel):
    """A figure on top of a cake."""
    kind: Literal["topper"]

    figure: str

