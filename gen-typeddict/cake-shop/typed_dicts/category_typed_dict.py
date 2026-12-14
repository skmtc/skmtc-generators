from __future__ import annotations

from typing import NotRequired, TypedDict


class CategoryTypedDict(TypedDict):
    """A category of cakes. A category can have categories in it."""
    name: str

    children: NotRequired[list[CategoryTypedDict]]

