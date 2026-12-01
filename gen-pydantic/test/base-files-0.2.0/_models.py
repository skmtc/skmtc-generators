"""The base class of every generated model.

This module is written by hand and is not generated: change it to change
how every model behaves.
"""

from __future__ import annotations

from pydantic import BaseModel as PydanticBaseModel
from pydantic import ConfigDict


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
