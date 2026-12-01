"""The HTTP layer under every generated method.

This module is written by hand and is not generated: add authentication,
retries or logging here. Each generated method calls `request` with the
operation's method, its path template and its parameters by location.
"""

from __future__ import annotations

from json import JSONDecodeError
from typing import Any, Mapping, Self
from urllib.parse import quote

import httpx
from pydantic import TypeAdapter, ValidationError


class APIError(Exception):
    """An answer of the API that the client cannot return. `response` is the answer."""

    def __init__(self, message: str, response: httpx.Response) -> None:
        super().__init__(message)
        self.response = response
        self.status_code = response.status_code


class APIStatusError(APIError):
    """The API answered with a 4xx or 5xx status."""

    def __init__(self, response: httpx.Response) -> None:
        super().__init__(
            f"{response.request.method} {response.request.url} returned {response.status_code}",
            response,
        )


class APIResponseValidationError(APIError):
    """The API answered with a body that does not match the OpenAPI document.

    The models are generated from the document, so the fault is in the
    document or in the API. `errors` has each place where they differ.
    """

    def __init__(self, response: httpx.Response, errors: list[Any]) -> None:
        self.errors = errors

        first = errors[0]
        place = ".".join(str(part) for part in first["loc"]) or "the body"

        super().__init__(
            f"The response of {response.request.method} {response.request.url} does not match the "
            f"OpenAPI document in {len(errors)} place(s). The first is `{place}`: {first['msg']}. "
            "Correct the document, or apply an overlay to it, then generate the client again.",
            response,
        )


def _to_wire(value: object) -> Any:
    """The JSON form of a value: a datetime is ISO 8601, a model is a dict of its keys on the wire."""
    return TypeAdapter(type(value)).dump_python(value, mode="json", by_alias=True, exclude_unset=True)


def _to_text(value: object) -> str:
    """The form of a value in a path or a header. JSON writes `true`, and `str` writes `True`."""
    wire = _to_wire(value)

    if isinstance(wire, bool):
        return "true" if wire else "false"

    return str(wire)


def _to_url(path: str, path_params: Mapping[str, object] | None) -> str:
    url = path

    for name, value in (path_params or {}).items():
        text = _to_text(value)

        # A dot segment is removed from a URL, so the request would go to another endpoint.
        if text in ("", ".", ".."):
            raise ValueError(f"The path parameter `{name}` cannot be {text!r}")

        url = url.replace("{" + name + "}", quote(text, safe=""))

    return url


def _without_none(values: Mapping[str, object] | None) -> dict[str, object]:
    return {name: value for name, value in (values or {}).items() if value is not None}


def _to_query(values: Mapping[str, object] | None) -> dict[str, Any]:
    return {name: _to_wire(value) for name, value in _without_none(values).items()}


def _to_headers(values: Mapping[str, object] | None) -> dict[str, str]:
    return {name: _to_text(value) for name, value in _without_none(values).items()}


def _to_json(body: object) -> object:
    # A field that the caller set to `None` is sent as `null`. A field that the caller did not set is not sent.
    return None if body is None else _to_wire(body)


def _to_result(response: httpx.Response, cast_to: Any) -> Any:
    if response.is_error:
        raise APIStatusError(response)

    # An operation can answer with a body for one status and with none for another (a 200 and a 204).
    if cast_to is None or not response.content:
        return None

    try:
        return TypeAdapter(cast_to).validate_python(response.json())
    except JSONDecodeError as error:
        raise APIResponseValidationError(response, [{"loc": (), "msg": f"The body is not JSON ({error.msg})"}]) from error
    except ValidationError as error:
        raise APIResponseValidationError(response, error.errors()) from error


class SyncAPIClient:
    """A blocking client.

    `base_url` and `headers` apply to each request, also with an `http_client` of your own.
    Give an `http_client` to set a proxy, a transport or a timeout.
    """

    def __init__(
        self,
        *,
        base_url: str,
        headers: Mapping[str, str] | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._http = http_client or httpx.Client(timeout=60.0)
        self._http.base_url = httpx.URL(base_url)
        self._http.headers.update(headers or {})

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
            params=_to_query(query),
            headers=_to_headers(headers),
            json=_to_json(body),
        )

        return _to_result(response, cast_to)

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()


class AsyncAPIClient:
    """An `asyncio` client. It takes what `SyncAPIClient` takes, with an `httpx.AsyncClient`."""

    def __init__(
        self,
        *,
        base_url: str,
        headers: Mapping[str, str] | None = None,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self._http = http_client or httpx.AsyncClient(timeout=60.0)
        self._http.base_url = httpx.URL(base_url)
        self._http.headers.update(headers or {})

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
            params=_to_query(query),
            headers=_to_headers(headers),
            json=_to_json(body),
        )

        return _to_result(response, cast_to)

    async def close(self) -> None:
        await self._http.aclose()

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.close()
