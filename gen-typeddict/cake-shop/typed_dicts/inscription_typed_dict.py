from __future__ import annotations

from typing import Literal, TypedDict


class InscriptionTypedDict(TypedDict):
    """Words on top of a cake."""
    kind: Literal["inscription"]

    text: str

