"""The HTTP layer under every generated method.

This module is written by hand and is not generated: add authentication,
retries or logging here. Each generated method calls `request` with the
operation's method, its path template and its parameters by location.
"""

from __future__ import annotations

from typing import Any, Mapping
from urllib.parse import quote

import httpx
from pydantic import TypeAdapter, ValidationError


class APIStatusError(Exception):
    """The API answered with a 4xx or 5xx status."""

    def __init__(self, response: httpx.Response) -> None:
        super().__init__(f"{response.request.method} {response.request.url} returned {response.status_code}")
        self.response = response
        self.status_code = response.status_code


class APIResponseValidationError(Exception):
    """The API answered with a body that does not match the OpenAPI document.

    The models are generated from the document, so the fault is in the
    document or in the API. `errors` has each place where they differ.
    """

    def __init__(self, response: httpx.Response, error: ValidationError) -> None:
        self.response = response
        self.errors = error.errors()

        first = self.errors[0]
        place = ".".join(str(part) for part in first["loc"])

        super().__init__(
            f"The response of {response.request.method} {response.request.url} does not match the "
            f"OpenAPI document in {len(self.errors)} place(s). The first is `{place}`: {first['msg']}. "
            "Correct the document, or apply an overlay to it, then generate the client again."
        )


def _to_url(path: str, path_params: Mapping[str, object] | None) -> str:
    url = path

    for name, value in (path_params or {}).items():
        url = url.replace("{" + name + "}", quote(str(value), safe=""))

    return url


def _without_none(values: Mapping[str, object] | None) -> dict[str, Any]:
    return {name: value for name, value in (values or {}).items() if value is not None}


def _to_headers(values: Mapping[str, object] | None) -> dict[str, str]:
    return {name: str(value) for name, value in _without_none(values).items()}


def _to_json(body: object) -> object:
    if body is None:
        return None

    return TypeAdapter(type(body)).dump_python(body, mode="json", by_alias=True, exclude_none=True)


def _to_result(response: httpx.Response, cast_to: Any) -> Any:
    if response.is_error:
        raise APIStatusError(response)

    if cast_to is None:
        return None

    try:
        return TypeAdapter(cast_to).validate_python(response.json())
    except ValidationError as error:
        raise APIResponseValidationError(response, error) from error


class SyncAPIClient:
    def __init__(
        self,
        *,
        base_url: str,
        headers: Mapping[str, str] | None = None,
        timeout: float = 60.0,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._http = http_client or httpx.Client(base_url=base_url, headers=headers, timeout=timeout)

    def request(
        self,
        method: str,
        path: str,
        *,
        path_params: Mapping[str, object] | None = None,
        query: Mapping[str, object] | None = None,
        headers: Mapping[str, object] | None = None,
        body: object = None,
        cast_to: Any,
    ) -> Any:
        response = self._http.request(
            method,
            _to_url(path, path_params),
            params=_without_none(query),
            headers=_to_headers(headers),
            json=_to_json(body),
        )

        return _to_result(response, cast_to)

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> SyncAPIClient:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()


class AsyncAPIClient:
    def __init__(
        self,
        *,
        base_url: str,
        headers: Mapping[str, str] | None = None,
        timeout: float = 60.0,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self._http = http_client or httpx.AsyncClient(base_url=base_url, headers=headers, timeout=timeout)

    async def request(
        self,
        method: str,
        path: str,
        *,
        path_params: Mapping[str, object] | None = None,
        query: Mapping[str, object] | None = None,
        headers: Mapping[str, object] | None = None,
        body: object = None,
        cast_to: Any,
    ) -> Any:
        response = await self._http.request(
            method,
            _to_url(path, path_params),
            params=_without_none(query),
            headers=_to_headers(headers),
            json=_to_json(body),
        )

        return _to_result(response, cast_to)

    async def close(self) -> None:
        await self._http.aclose()

    async def __aenter__(self) -> AsyncAPIClient:
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.close()
