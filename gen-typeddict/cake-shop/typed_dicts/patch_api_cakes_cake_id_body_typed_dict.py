from __future__ import annotations

from typing import NotRequired, TypedDict

from .money_typed_dict import MoneyTypedDict


class PatchApiCakesCakeIdBodyTypedDict(TypedDict):
    name: NotRequired[str]

    price: NotRequired[MoneyTypedDict]

    vegan: NotRequired[bool]

