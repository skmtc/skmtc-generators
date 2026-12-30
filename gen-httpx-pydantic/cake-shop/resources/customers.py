from __future__ import annotations

from uuid import UUID

from .._resource import AsyncAPIResource, SyncAPIResource
from ..types.customer import Customer


class CustomersResource(SyncAPIResource):
    """The people who order."""

    def get_api_customers_customer_id(self, customer_id: UUID) -> Customer:
        """Get a customer."""
        return self._client.request(
            "get",
            "/customers/{customerId}",
            path_params={"customerId": customer_id},
            cast_to=Customer,
        )


class AsyncCustomersResource(AsyncAPIResource):
    """The people who order."""

    async def get_api_customers_customer_id(self, customer_id: UUID) -> Customer:
        """Get a customer."""
        return await self._client.request(
            "get",
            "/customers/{customerId}",
            path_params={"customerId": customer_id},
            cast_to=Customer,
        )
