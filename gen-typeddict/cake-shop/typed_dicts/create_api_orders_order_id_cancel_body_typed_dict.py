from __future__ import annotations

from typing import NotRequired, TypedDict

from .create_api_orders_order_id_cancel_body_properties_reason_typed_dict import (
    CreateApiOrdersOrderIdCancelBodyPropertiesReasonTypedDict,
)


class CreateApiOrdersOrderIdCancelBodyTypedDict(TypedDict):
    reason: CreateApiOrdersOrderIdCancelBodyPropertiesReasonTypedDict

    comment: NotRequired[str]
