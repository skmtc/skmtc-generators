from __future__ import annotations

from typing import NotRequired, TypedDict


class ShippingPropertiesAddressTypedDict(TypedDict):
    line1: str

    line2: NotRequired[str]

    city: str

    postcode: str

    country: str

