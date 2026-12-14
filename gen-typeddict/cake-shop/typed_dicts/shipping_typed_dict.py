from __future__ import annotations

from typing import NotRequired, TypedDict

from .shipping_properties_address_typed_dict import ShippingPropertiesAddressTypedDict


class ShippingTypedDict(TypedDict):
    """The shop sends the order to an address."""
    address: ShippingPropertiesAddressTypedDict

    courier: NotRequired[str]

