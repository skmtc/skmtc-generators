from __future__ import annotations

from typing import Literal


type OrderStatusTypedDict = Literal[
    "placed", "baking", "ready", "delivered", "cancelled"
]
