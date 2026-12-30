from __future__ import annotations

from typing import TypedDict

from .order_status_typed_dict import OrderStatusTypedDict


class WebhooksOrderStatusChangedPostRequestBodyContentApplicationJsontdwii0SchemaTypedDict(
    TypedDict
):
    orderId: str

    status: OrderStatusTypedDict
