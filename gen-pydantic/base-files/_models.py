"""The base class of every generated model.

This module is written by hand and is not generated: change it to change
how every model behaves.
"""

from __future__ import annotations

from typing import Annotated, Any

from pydantic import BaseModel as PydanticBaseModel
from pydantic import BeforeValidator, ConfigDict
from pydantic_core import PydanticCustomError


def _only_bool(value: Any) -> Any:
    if value is None or isinstance(value, bool):
        return value

    raise PydanticCustomError("exact_bool", "Input should be a boolean of the enum, and no number or text")


def _not_bool(value: Any) -> Any:
    if isinstance(value, bool):
        raise PydanticCustomError("exact_int", "Input should be an integer of the enum, and no boolean")

    return value


# The type of an enum of booleans or of integers: `ExactBool[Literal[True]]`, `ExactInt[Literal[1, 2]]`.
#
# Python sees `True`, `1` and `1.0` as equal, and pydantic takes one for another in a `Literal`. A plain
# `Literal[False]` in a union would then turn a valid `0` into `False`. With these, a boolean enum takes
# only a `bool`, and an integer enum takes no `bool`. A type checker reads each one as its `Literal`.
type ExactBool[T] = Annotated[T, BeforeValidator(_only_bool)]
type ExactInt[T] = Annotated[T, BeforeValidator(_not_bool)]


class BaseModel(PydanticBaseModel):
    model_config = ConfigDict(
        # A field is set by its Python name or by its key on the wire.
        populate_by_name=True,
        # A key that the document does not name is kept, not refused: an
        # API can add a field before the client is generated again.
        extra="allow",
        # The docstring under a field is its description.
        use_attribute_docstrings=True,
    )
