from __future__ import annotations

from pydantic import Field
from uuid import UUID

from .._models import BaseModel
from .order_status import OrderStatus


class WebhooksOrderStatusChangedPostRequestBodyContentApplicationJsontdwii0Schema(
    BaseModel
):
    order_id: UUID = Field(validation_alias="orderId", serialization_alias="orderId")

    status: OrderStatus
