"""The HTTP layer under every generated method.

This module is written by hand and is not generated: add authentication,
retries or logging here. Each generated method calls `request` with the
operation's method, its path template and its parameters by location.

Each request is complete: it has an absolute URL and its own headers. A
client never changes the `httpx` client that you give it, so many clients
can share one, each with its own host and login.
"""

from __future__ import annotations

import json
from typing import Any, Mapping, Self
from urllib.parse import quote

import httpx
from pydantic import TypeAdapter, ValidationError


def _to_place(response: httpx.Response) -> str:
    """The request of a response, for a message. A user name and a password in the URL are left out."""
    request = response.request

    return f"{request.method} {request.url.copy_with(userinfo=b'')}"


class APIError(Exception):
    """An answer of the API that the client cannot return. `response` is the answer."""

    def __init__(self, message: str, response: httpx.Response) -> None:
        super().__init__(message)
        self.response = response
        self.status_code = response.status_code


class APIStatusError(APIError):
    """The API answered with a status that is not 2xx.

    A redirect (3xx) is one: the client does not follow it, because a
    redirect to another host would take your headers with it.
    """

    def __init__(self, response: httpx.Response) -> None:
        super().__init__(f"{_to_place(response)} returned {response.status_code}", response)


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
            f"The response of {_to_place(response)} does not match the "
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


def _to_base_url(base_url: str | httpx.URL) -> httpx.URL:
    """The base URL of a client, checked.

    A relative one would send each request to the host of the `httpx` client. The
    message does not show the URL, which can hold a password.
    """
    message = (
        "`base_url` must be an absolute `http` or `https` URL with a host, and with no query, no fragment, "
        "no space and no backslash"
    )

    # `None` is what an environment variable that is not set gives.
    if not isinstance(base_url, (str, httpx.URL)):
        raise TypeError(f"`base_url` must be a `str` or an `httpx.URL`, not `{type(base_url).__name__}`")

    text = str(base_url)

    # httpx reads `https://a.test?` as a URL with no query. It reads a space as a part of the host,
    # and `https://a.test\\@b.test` as the host `b.test`.
    if any(character in "?#\\" or character.isspace() for character in text):
        raise ValueError(message)

    try:
        url = httpx.URL(text)
    except httpx.InvalidURL:
        url = None

    # Raised here, and not in the `except` block, so that the error of httpx is not kept with this one.
    if url is None or url.scheme not in ("http", "https") or not url.host:
        raise ValueError(message)

    return url


def _to_url(base_url: httpx.URL, path: str, path_params: Mapping[str, object] | None) -> str:
    """The absolute URL of a request: the base URL, with the path added to its end.

    httpx joins a relative URL to its `base_url` in the same way. A path prefix of the base URL
    stays. A path that starts with `//` stays on the host of the base URL.
    """
    base = str(base_url)
    for name, value in (path_params or {}).items():
        text = _to_text(value)

        # A dot segment is removed from a URL, so the request would go to another endpoint.
        if text in ("", ".", ".."):
            raise ValueError(f"The path parameter `{name}` cannot be {text!r}")

        path = path.replace("{" + name + "}", quote(text, safe=""))

    return f"{base if base.endswith('/') else base + '/'}{path.lstrip('/')}"


def _without_none(values: Mapping[str, object] | None) -> dict[str, object]:
    return {name: value for name, value in (values or {}).items() if value is not None}


def _to_query(values: Mapping[str, object] | None) -> dict[str, Any]:
    return {name: _to_wire(value) for name, value in _without_none(values).items()}


def _to_headers(defaults: httpx.Headers, values: Mapping[str, object] | None) -> httpx.Headers:
    """`defaults`, with each of `values` in the place of a default of that name. A name is the same in any case."""
    headers = httpx.Headers(defaults)

    for name, value in _without_none(values).items():
        headers[name] = _to_text(value)

    return headers


def _to_json(body: object) -> object:
    # A field that the caller set to `None` is sent as `null`. A field that the caller did not set is not sent.
    return None if body is None else _to_wire(body)


def _has_login(base_url: httpx.URL, headers: httpx.Headers) -> bool:
    """Whether a request has a login of its own: an `Authorization` header, or a user name or password in the base URL."""
    # httpx sends the login of a URL only when it has a user name or a password: `https://:@a.test` has none.
    in_url = bool(base_url.username or base_url.password)
    in_header = "Authorization" in headers

    if in_url and in_header:
        raise ValueError(
            "A request cannot have an `Authorization` header and a user name or password in `base_url`. Give one login."
        )

    return in_url or in_header


def _has_body(status_code: int, has_body: Mapping[str, bool] | None) -> bool:
    """Whether the document gives a status a body.

    `has_body` has the success statuses of the document: `"200"` or `"2XX"`. An exact status wins
    over the range. A status that the document does not name is read as one with a body.
    """
    statuses = has_body or {}

    for status in (str(status_code), f"{status_code // 100}XX"):
        if status in statuses:
            return statuses[status]

    return True


def _to_result(
    response: httpx.Response,
    cast_to: Any,
    has_body: Mapping[str, bool] | None,
    undecoded: httpx.DecodingError | None,
) -> Any:
    """The value of a response whose body was read. `undecoded` is the error of that read, when it failed."""
    if not response.is_success:
        raise APIStatusError(response) from undecoded

    # Only a status that the document gives no body is `None`. A body that it has all the same is not used.
    if cast_to is None or not _has_body(response.status_code, has_body):
        return None

    if undecoded is not None:
        raise APIResponseValidationError(
            response, [{"loc": (), "msg": f"The body cannot be decoded ({undecoded})"}]
        ) from undecoded

    if not response.content:
        raise APIResponseValidationError(response, [{"loc": (), "msg": "The body is empty"}])

    try:
        data = json.loads(response.content)
    # A body that is not JSON, or not in an encoding of JSON: `JSONDecodeError`, `UnicodeDecodeError`.
    except ValueError as error:
        raise APIResponseValidationError(response, [{"loc": (), "msg": f"The body is not JSON ({error})"}]) from error

    try:
        # A response has the keys of the wire. A key that is the Python name of a field with another
        # key on the wire is not that field: it stays an extra key.
        return TypeAdapter(cast_to).validate_python(data, by_alias=True, by_name=False)
    except ValidationError as error:
        raise APIResponseValidationError(response, error.errors()) from error


class _APIClient:
    """What the blocking client and the `asyncio` client share: the base URL, the headers, and how a request is made."""

    def __init__(self, *, base_url: str | httpx.URL, headers: Mapping[str, str] | None) -> None:
        self._base_url = _to_base_url(base_url)
        # As httpx reads them: a name that an `httpx.Headers` has two times stays two headers.
        self._headers = httpx.Headers(headers)

        _has_login(self._base_url, self._headers)

    def _to_request(
        self,
        method: str,
        path: str,
        *,
        path_params: Mapping[str, object] | None,
        query: Mapping[str, object] | None,
        headers: Mapping[str, object] | None,
        body: object,
    ) -> dict[str, Any]:
        """The arguments of `stream` of an `httpx` client, for one complete request."""
        request_headers = _to_headers(self._headers, headers)

        request: dict[str, Any] = {
            "method": method,
            "url": _to_url(self._base_url, path, path_params),
            "params": _to_query(query),
            "headers": request_headers,
            "json": _to_json(body),
            # A redirect to another host would take each header but `Authorization` with it.
            "follow_redirects": False,
        }

        # `auth` of the `httpx` client would replace the login of this request. With `None`, httpx
        # sends the `Authorization` header as it is, or reads the user name and password of the URL.
        if _has_login(self._base_url, request_headers):
            request["auth"] = None

        return request


class SyncAPIClient(_APIClient):
    """A blocking client.

    `base_url` and `headers` apply to each request of this client, also with an `http_client` of your own.
    Give an `http_client` to set a proxy, a transport or a timeout. This client does not change it and does
    not close it: many clients can share one, each with its own `base_url` and `headers`. They share its
    cookies and its default headers.
    """

    def __init__(
        self,
        *,
        base_url: str | httpx.URL,
        headers: Mapping[str, str] | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        super().__init__(base_url=base_url, headers=headers)
        self._owns_http = http_client is None
        self._http = http_client or httpx.Client(timeout=60.0)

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
        has_body: Mapping[str, bool] | None = None,
    ) -> Any:
        request = self._to_request(method, path, path_params=path_params, query=query, headers=headers, body=body)

        # An error before this block has a response is not of this client: it goes to the caller as it is.
        with self._http.stream(**request) as response:
            undecoded = None

            try:
                response.read()
            except httpx.DecodingError as error:
                undecoded = error

            return _to_result(response, cast_to, has_body, undecoded)

    def close(self) -> None:
        """Closes the `httpx` client that this client made. One that you gave stays open."""
        if self._owns_http:
            self._http.close()

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()


class AsyncAPIClient(_APIClient):
    """An `asyncio` client. It takes what `SyncAPIClient` takes, with an `httpx.AsyncClient`."""

    def __init__(
        self,
        *,
        base_url: str | httpx.URL,
        headers: Mapping[str, str] | None = None,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        super().__init__(base_url=base_url, headers=headers)
        self._owns_http = http_client is None
        self._http = http_client or httpx.AsyncClient(timeout=60.0)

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
        has_body: Mapping[str, bool] | None = None,
    ) -> Any:
        request = self._to_request(method, path, path_params=path_params, query=query, headers=headers, body=body)

        # An error before this block has a response is not of this client: it goes to the caller as it is.
        async with self._http.stream(**request) as response:
            undecoded = None

            try:
                await response.aread()
            except httpx.DecodingError as error:
                undecoded = error

            return _to_result(response, cast_to, has_body, undecoded)

    async def close(self) -> None:
        """Closes the `httpx` client that this client made. One that you gave stays open."""
        if self._owns_http:
            await self._http.aclose()

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.close()
