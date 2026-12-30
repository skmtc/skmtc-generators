from __future__ import annotations

from typing import NotRequired, TypedDict

from .new_order_properties_delivery_typed_dict import (
    NewOrderPropertiesDeliveryTypedDict,
)
from .order_item_typed_dict import OrderItemTypedDict
from .priority_typed_dict import PriorityTypedDict


class NewOrderTypedDict(TypedDict):
    """An order as a customer places it."""

    customerId: str

    items: list[OrderItemTypedDict]

    delivery: NewOrderPropertiesDeliveryTypedDict

    priority: NotRequired[PriorityTypedDict]

    giftWrap: NotRequired[bool]

    notes: NotRequired[str | None]
