from __future__ import annotations

from .pickup_typed_dict import PickupTypedDict
from .shipping_typed_dict import ShippingTypedDict


type NewOrderPropertiesDeliveryTypedDict = PickupTypedDict | ShippingTypedDict
