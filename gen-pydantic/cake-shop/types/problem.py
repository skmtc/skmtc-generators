from __future__ import annotations

from .._models import BaseModel
from .problem_properties_errors_items import ProblemPropertiesErrorsItems


class Problem(BaseModel):
    """Why a request failed."""
    type: str | None = None

    title: str

    status: int

    detail: str | None = None

    errors: list[ProblemPropertiesErrorsItems] | None = None

