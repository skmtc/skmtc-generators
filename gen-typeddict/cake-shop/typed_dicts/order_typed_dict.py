from __future__ import annotations

from typing import NotRequired, TypedDict

from .customer_typed_dict import CustomerTypedDict
from .money_typed_dict import MoneyTypedDict
from .order_item_typed_dict import OrderItemTypedDict
from .order_properties_delivery_typed_dict import OrderPropertiesDeliveryTypedDict
from .order_status_typed_dict import OrderStatusTypedDict
from .priority_typed_dict import PriorityTypedDict


class OrderTypedDict(TypedDict):
    """An order that the shop took."""
    id: NotRequired[str]

    customer: CustomerTypedDict

    items: list[OrderItemTypedDict]

    status: OrderStatusTypedDict

    priority: NotRequired[PriorityTypedDict]

    total: MoneyTypedDict

    delivery: OrderPropertiesDeliveryTypedDict

    giftWrap: NotRequired[bool]

    notes: NotRequired[str | None]

    placedAt: str

