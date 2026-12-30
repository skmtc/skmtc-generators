from __future__ import annotations

from uuid import UUID

from .._resource import AsyncAPIResource, SyncAPIResource
from ..types.cake import Cake
from ..types.cake_page import CakePage
from ..types.category import Category
from ..types.flavor import Flavor
from ..types.patch_api_cakes_cake_id_body import PatchApiCakesCakeIdBody


class CakesResource(SyncAPIResource):
    """The cakes that the shop sells."""

    def get_api_cakes(
        self,
        *,
        flavor: Flavor | None = None,
        vegan: bool | None = None,
        tags: list[str] | None = None,
        limit: int | None = None,
        cursor: str | None = None,
        x_request_id: UUID | None = None,
    ) -> CakePage:
        """List the cakes."""
        return self._client.request(
            "get",
            "/cakes",
            query={
                "flavor": flavor,
                "vegan": vegan,
                "tags": tags,
                "limit": limit,
                "cursor": cursor,
            },
            headers={"X-Request-Id": x_request_id},
            cast_to=CakePage,
        )

    def create_api_cakes(self, *, body: Cake) -> Cake:
        """Add a cake."""
        return self._client.request("post", "/cakes", body=body, cast_to=Cake)

    def get_api_cakes_cake_id(self, cake_id: UUID) -> Cake:
        """Get a cake."""
        return self._client.request(
            "get", "/cakes/{cakeId}", path_params={"cakeId": cake_id}, cast_to=Cake
        )

    def update_api_cakes_cake_id(self, cake_id: UUID, *, body: Cake) -> Cake:
        """Replace a cake."""
        return self._client.request(
            "put",
            "/cakes/{cakeId}",
            path_params={"cakeId": cake_id},
            body=body,
            cast_to=Cake,
        )

    def patch_api_cakes_cake_id(
        self, cake_id: UUID, *, body: PatchApiCakesCakeIdBody
    ) -> Cake:
        """Change a cake."""
        return self._client.request(
            "patch",
            "/cakes/{cakeId}",
            path_params={"cakeId": cake_id},
            body=body,
            cast_to=Cake,
        )

    def delete_api_cakes_cake_id(self, cake_id: UUID) -> None:
        """Remove a cake."""
        return self._client.request(
            "delete", "/cakes/{cakeId}", path_params={"cakeId": cake_id}, cast_to=None
        )

    def get_api_categories(self) -> list[Category]:
        """List the categories."""
        return self._client.request("get", "/categories", cast_to=list[Category])


class AsyncCakesResource(AsyncAPIResource):
    """The cakes that the shop sells."""

    async def get_api_cakes(
        self,
        *,
        flavor: Flavor | None = None,
        vegan: bool | None = None,
        tags: list[str] | None = None,
        limit: int | None = None,
        cursor: str | None = None,
        x_request_id: UUID | None = None,
    ) -> CakePage:
        """List the cakes."""
        return await self._client.request(
            "get",
            "/cakes",
            query={
                "flavor": flavor,
                "vegan": vegan,
                "tags": tags,
                "limit": limit,
                "cursor": cursor,
            },
            headers={"X-Request-Id": x_request_id},
            cast_to=CakePage,
        )

    async def create_api_cakes(self, *, body: Cake) -> Cake:
        """Add a cake."""
        return await self._client.request("post", "/cakes", body=body, cast_to=Cake)

    async def get_api_cakes_cake_id(self, cake_id: UUID) -> Cake:
        """Get a cake."""
        return await self._client.request(
            "get", "/cakes/{cakeId}", path_params={"cakeId": cake_id}, cast_to=Cake
        )

    async def update_api_cakes_cake_id(self, cake_id: UUID, *, body: Cake) -> Cake:
        """Replace a cake."""
        return await self._client.request(
            "put",
            "/cakes/{cakeId}",
            path_params={"cakeId": cake_id},
            body=body,
            cast_to=Cake,
        )

    async def patch_api_cakes_cake_id(
        self, cake_id: UUID, *, body: PatchApiCakesCakeIdBody
    ) -> Cake:
        """Change a cake."""
        return await self._client.request(
            "patch",
            "/cakes/{cakeId}",
            path_params={"cakeId": cake_id},
            body=body,
            cast_to=Cake,
        )

    async def delete_api_cakes_cake_id(self, cake_id: UUID) -> None:
        """Remove a cake."""
        return await self._client.request(
            "delete", "/cakes/{cakeId}", path_params={"cakeId": cake_id}, cast_to=None
        )

    async def get_api_categories(self) -> list[Category]:
        """List the categories."""
        return await self._client.request("get", "/categories", cast_to=list[Category])
