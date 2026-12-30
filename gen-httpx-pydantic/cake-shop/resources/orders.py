from __future__ import annotations

from uuid import UUID

from .._resource import AsyncAPIResource, SyncAPIResource
from ..types.new_order import NewOrder
from ..types.order import Order


class OrdersResource(SyncAPIResource):
    """The orders of the customers."""

    def create_api_orders(self, *, body: NewOrder) -> Order:
        """Place an order."""
        return self._client.request("post", "/orders", body=body, cast_to=Order)

    def get_api_orders_order_id(self, order_id: UUID) -> Order:
        """Get an order."""
        return self._client.request(
            "get", "/orders/{orderId}", path_params={"orderId": order_id}, cast_to=Order
        )


class AsyncOrdersResource(AsyncAPIResource):
    """The orders of the customers."""

    async def create_api_orders(self, *, body: NewOrder) -> Order:
        """Place an order."""
        return await self._client.request("post", "/orders", body=body, cast_to=Order)

    async def get_api_orders_order_id(self, order_id: UUID) -> Order:
        """Get an order."""
        return await self._client.request(
            "get", "/orders/{orderId}", path_params={"orderId": order_id}, cast_to=Order
        )
