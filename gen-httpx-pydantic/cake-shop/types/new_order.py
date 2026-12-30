from __future__ import annotations

from pydantic import Field
from uuid import UUID

from .._models import BaseModel
from .new_order_properties_delivery import NewOrderPropertiesDelivery
from .order_item import OrderItem
from .priority import Priority


class NewOrder(BaseModel):
    """An order as a customer places it."""

    customer_id: UUID = Field(
        validation_alias="customerId", serialization_alias="customerId"
    )

    items: list[OrderItem]

    delivery: NewOrderPropertiesDelivery

    priority: Priority | None = None

    gift_wrap: bool | None = Field(
        default=None, validation_alias="giftWrap", serialization_alias="giftWrap"
    )

    notes: str | None = None
