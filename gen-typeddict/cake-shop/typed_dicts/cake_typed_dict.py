from __future__ import annotations

from typing import NotRequired, TypedDict

from .cake_properties_nutrition_typed_dict import CakePropertiesNutritionTypedDict
from .decoration_typed_dict import DecorationTypedDict
from .flavor_typed_dict import FlavorTypedDict
from .money_typed_dict import MoneyTypedDict


class CakeTypedDict(TypedDict):
    """A cake that the shop sells."""
    id: NotRequired[str]

    name: str

    sku: NotRequired[str]
    """The stock number of the cake."""
    flavor: FlavorTypedDict

    price: MoneyTypedDict

    layers: int

    vegan: NotRequired[bool]

    rating: NotRequired[float]

    tags: NotRequired[list[str]]

    decoration: NotRequired[DecorationTypedDict]

    nutrition: NotRequired[CakePropertiesNutritionTypedDict]

    recipeNotes: NotRequired[str]
    """Notes for the bakers. The shop does not send them back."""
    shape: NotRequired[str]
    """Use `tags`."""
    retiredAt: NotRequired[str | None]

    createdAt: NotRequired[str]

