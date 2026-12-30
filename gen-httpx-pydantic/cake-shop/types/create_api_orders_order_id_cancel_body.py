from __future__ import annotations

from .._models import BaseModel
from .create_api_orders_order_id_cancel_body_properties_reason import (
    CreateApiOrdersOrderIdCancelBodyPropertiesReason,
)


class CreateApiOrdersOrderIdCancelBody(BaseModel):
    reason: CreateApiOrdersOrderIdCancelBodyPropertiesReason

    comment: str | None = None
