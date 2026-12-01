"""The base class of every generated model, and the checks of its enums.

This module is written by hand and is not generated: change it to change
how every model behaves.
"""

from __future__ import annotations

from pydantic import BaseModel as PydanticBaseModel
from pydantic import BeforeValidator, ConfigDict
from pydantic_core import PydanticCustomError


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


# Python sees `True`, `1` and `1.0` as equal, so a `Literal` takes each one
# for the others. In a union, it would take a value of another member:
# `0` would be `False` in `Literal[False] | int`. These checks run before
# the `Literal`, and `None` passes both. They raise `PydanticCustomError`,
# and not `ValueError`, so that `errors()` can be written as JSON.


def _only_bool(value: object) -> object:
    if value is None or isinstance(value, bool):
        return value

    raise PydanticCustomError("only_bool", "The value must be a boolean")


def _not_bool(value: object) -> object:
    if isinstance(value, bool):
        raise PydanticCustomError("not_bool", "The value must not be a boolean")

    return value


# For a `Literal` of booleans: `Annotated[Literal[True], OnlyBool]`.
OnlyBool = BeforeValidator(_only_bool)

# For a `Literal` of integers: `Annotated[Literal[1, 2], NotBool]`.
NotBool = BeforeValidator(_not_bool)
