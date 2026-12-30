from __future__ import annotations

from datetime import datetime
from pydantic import Field
from uuid import UUID

from .._models import BaseModel
from .customer import Customer
from .money import Money
from .order_item import OrderItem
from .order_properties_delivery import OrderPropertiesDelivery
from .order_status import OrderStatus
from .priority import Priority


class Order(BaseModel):
    """An order that the shop took."""

    id: UUID | None = None

    customer: Customer

    items: list[OrderItem]

    status: OrderStatus

    priority: Priority | None = None

    total: Money

    delivery: OrderPropertiesDelivery

    gift_wrap: bool | None = Field(
        default=None, validation_alias="giftWrap", serialization_alias="giftWrap"
    )

    notes: str | None = None

    placed_at: datetime = Field(
        validation_alias="placedAt", serialization_alias="placedAt"
    )
