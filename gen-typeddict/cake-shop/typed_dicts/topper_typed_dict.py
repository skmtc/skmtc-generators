from __future__ import annotations

from typing import Literal, TypedDict


class TopperTypedDict(TypedDict):
    """A figure on top of a cake."""
    kind: Literal["topper"]

    figure: str

