from __future__ import annotations

from functools import cached_property

from ._base_client import AsyncAPIClient, SyncAPIClient
from .resources.cakes import AsyncCakesResource, CakesResource
from .resources.customers import AsyncCustomersResource, CustomersResource
from .resources.orders import AsyncOrdersResource, OrdersResource


class Client(SyncAPIClient):
    @cached_property
    def cakes(self) -> CakesResource:
        return CakesResource(self)

    @cached_property
    def orders(self) -> OrdersResource:
        return OrdersResource(self)

    @cached_property
    def customers(self) -> CustomersResource:
        return CustomersResource(self)


class AsyncClient(AsyncAPIClient):
    @cached_property
    def cakes(self) -> AsyncCakesResource:
        return AsyncCakesResource(self)

    @cached_property
    def orders(self) -> AsyncOrdersResource:
        return AsyncOrdersResource(self)

    @cached_property
    def customers(self) -> AsyncCustomersResource:
        return AsyncCustomersResource(self)
