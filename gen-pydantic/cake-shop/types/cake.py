from __future__ import annotations

from datetime import datetime
from pydantic import Field
from uuid import UUID

from .._models import BaseModel
from .cake_properties_nutrition import CakePropertiesNutrition
from .decoration import Decoration
from .flavor import Flavor
from .money import Money


class Cake(BaseModel):
    """A cake that the shop sells."""

    id: UUID | None = None

    name: str

    sku: str | None = None
    """The stock number of the cake."""
    flavor: Flavor

    price: Money

    layers: int

    vegan: bool | None = None

    rating: float | None = None

    tags: list[str] | None = None

    decoration: Decoration | None = None

    nutrition: CakePropertiesNutrition | None = None

    recipe_notes: str | None = Field(
        default=None, validation_alias="recipeNotes", serialization_alias="recipeNotes"
    )
    """Notes for the bakers. The shop does not send them back."""
    shape: str | None = None
    """Use `tags`."""
    retired_at: datetime | None = Field(
        default=None, validation_alias="retiredAt", serialization_alias="retiredAt"
    )

    created_at: datetime | None = Field(
        default=None, validation_alias="createdAt", serialization_alias="createdAt"
    )
