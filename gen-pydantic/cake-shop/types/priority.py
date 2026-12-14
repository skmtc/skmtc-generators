from __future__ import annotations

from typing import Literal

from .._models import ExactInt


type Priority = ExactInt[Literal[1, 2, 3]]
