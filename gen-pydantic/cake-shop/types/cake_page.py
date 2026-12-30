from __future__ import annotations

from pydantic import Field

from .._models import BaseModel
from .cake import Cake


class CakePage(BaseModel):
    """One page of cakes."""

    items: list[Cake]

    next_cursor: str | None = Field(
        default=None, validation_alias="nextCursor", serialization_alias="nextCursor"
    )
