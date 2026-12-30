from __future__ import annotations

from typing import NotRequired, TypedDict

from .problem_properties_errors_items_typed_dict import (
    ProblemPropertiesErrorsItemsTypedDict,
)


class ProblemTypedDict(TypedDict):
    """Why a request failed."""

    type: NotRequired[str]

    title: str

    status: int

    detail: NotRequired[str]

    errors: NotRequired[list[ProblemPropertiesErrorsItemsTypedDict]]
