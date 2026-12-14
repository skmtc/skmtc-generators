from __future__ import annotations

from typing import NotRequired, TypedDict

from .cake_typed_dict import CakeTypedDict


class CakePageTypedDict(TypedDict):
    """One page of cakes."""
    items: list[CakeTypedDict]

    nextCursor: NotRequired[str | None]

