"""The HTTP layer under every generated method.

This module is written by hand and is not generated: add authentication,
retries or logging here. Each generated method calls `request` with the
operation's method, its path template and its parameters by location.
"""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any, Awaitable, Callable, Mapping, NotRequired, Self, TypedDict
from urllib.parse import quote

import httpx
from pydantic import TypeAdapter, ValidationError


def _to_name(response: httpx.Response) -> str:
    """The request of a response, for a message. It has no query, because a query can hold an API key."""
    return f"{response.request.method} {response.request.url.copy_with(query=None)}"


class APIError(Exception):
    """An answer of the API that the client cannot return. `response` is the answer."""

    def __init__(self, message: str, response: httpx.Response) -> None:
        super().__init__(message)
        self.response = response
        self.status_code = response.status_code


class APIStatusError(APIError):
    """The API answered with a status that is not 2xx. This includes a redirect, which the client does not follow."""

    def __init__(self, response: httpx.Response) -> None:
        super().__init__(f"{_to_name(response)} returned {response.status_code}", response)


class APIResponseValidationError(APIError):
    """The API answered with a body that does not match the OpenAPI document, or that cannot be read.

    An empty body is an error too, when the document does not say that the
    status has no body. The models are generated from the document, so the
    fault is in the document or in the API. `errors` has each place where
    they differ.
    """

    def __init__(self, response: httpx.Response, errors: list[Any]) -> None:
        self.errors = errors

        first = errors[0]
        place = ".".join(str(part) for part in first["loc"]) or "the body"

        super().__init__(
            f"The response {response.status_code} of {_to_name(response)} does not match the "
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


def _to_base_url(base_url: str) -> httpx.URL:
    """The base URL, with a `/` at its end. Raises `ValueError` when a request could go to another place."""
    try:
        url = httpx.URL(base_url)
    except (httpx.InvalidURL, TypeError, ValueError):
        # A `TypeError` is a value that is not text, such as the `HttpUrl` of pydantic.
        url = None

    # Not in the `except`: the error of `httpx` can show a part of the password, and this one would then hold it.
    if (
        url is None
        or url.scheme not in ("http", "https")
        or not url.raw_host
        or any(mark in str(url) for mark in "?#")
    ):
        raise ValueError("`base_url` must be an absolute http or https URL with a host, no query and no fragment")

    # The trap: `raw_path` is `/` for `https://a.test` too, but its text has no `/` at its end. A path added
    # to that text would be a part of the host. So this always writes the `/`.
    return url.copy_with(raw_path=url.raw_path.removesuffix(b"/") + b"/")


def _to_url(base_url: httpx.URL, path: str, path_params: Mapping[str, object] | None) -> str:
    """The absolute URL of a request. The base URL ends in `/`, so no path can change its host."""
    url_path = path.removeprefix("/")

    for name, value in (path_params or {}).items():
        text = _to_text(value)

        # A dot segment is removed from a URL, so the request would go to another endpoint.
        if text in ("", ".", ".."):
            raise ValueError(f"The path parameter `{name}` cannot be {text!r}")

        url_path = url_path.replace("{" + name + "}", quote(text, safe=""))

    return f"{base_url}{url_path}"


def _without_none(values: Mapping[str, object] | None) -> dict[str, object]:
    return {name: value for name, value in (values or {}).items() if value is not None}


def _to_query(values: Mapping[str, object] | None) -> dict[str, Any]:
    return {name: _to_wire(value) for name, value in _without_none(values).items()}


def _to_headers(values: Mapping[str, object] | None) -> dict[str, str]:
    return {name: _to_text(value) for name, value in _without_none(values).items()}


def _to_sent_headers(headers: Mapping[str, str] | None) -> httpx.Headers:
    """The headers as `httpx` sends them. The error of `httpx` for a wrong value shows it, and this one does not."""
    # `items()` of `httpx.Headers` joins the values of a repeated name, and this hides a space at an end.
    items = headers.multi_items() if isinstance(headers, httpx.Headers) else (headers or {}).items()

    for name, value in items:
        # The SDK takes text only. `httpx` cannot send text that is not ASCII, that has a space or a tab at an
        # end, or that has one of these control characters.
        if (
            not isinstance(value, str)
            or not value.isascii()
            or value != value.strip(" \t")
            or any(mark in value for mark in "\0\n\r\v\f")
        ):
            raise ValueError(
                f"The value of the header {name!r} must be ASCII text, with no line break and no space at an end"
            )

    return httpx.Headers(headers)


def _to_json(body: object) -> object:
    # A field that the caller set to `None` is sent as `null`. A field that the caller did not set is not sent.
    return None if body is None else _to_wire(body)


class _OneRequest:
    """Goes before the class of an `httpx` client, in the class of an object that sends one request.

    That object shares its connections with the client, so it must not close them when Python deletes it.
    """

    def __init_subclass__(cls) -> None:
        """Does nothing. The client's class can have one, for the subclasses that its author writes."""

    def __del__(self) -> None:
        """Does nothing. The client's class can have one that closes the connections."""


@lru_cache
def _to_one_request_class(http_class: type) -> type:
    return type(http_class.__name__, (_OneRequest, http_class), {})


def _to_one_request[Http: (httpx.Client, httpx.AsyncClient)](
    http: Http, forget: Any, keep: Any, end_hooks: Any, *, own_cookies: bool
) -> Http:
    """An object that sends one request with the connections, the settings and the methods of `http`.

    It has hooks of its own, so nothing is written to `http`. `httpx` keeps the cookies of each
    response on the object that sent the request. On the caller's client, the session of one SDK client
    would go out with the requests of another one. With `own_cookies`, the object has a copy of them.
    """
    # The trap: `copy.copy` gives an object that has the caller's `__del__`. It also looks for `__setstate__`
    # before the object has its attributes, and a `__getattr__` that reads one then never ends.
    one_request: Http = object.__new__(_to_one_request_class(type(http)))
    vars(one_request).update(vars(http))

    hooks = http.event_hooks
    one_request.event_hooks = {
        "request": [forget, *hooks["request"]],
        "response": [keep, *hooks["response"], end_hooks],
    }

    if own_cookies:
        one_request.cookies = http.cookies

    return one_request


class _Answer:
    """Keeps the answer to the SDK's own request until `stream` returns it.

    An error that `httpx` raises before that does not have the answer. The `auth` and the subclass of
    the caller can send other requests with the same hooks, and their answers are never kept.
    """

    def __init__(self, method: str, url: str) -> None:
        # `httpx` keeps the extensions when it sends a request again. An `auth` can copy them to a request of
        # its own, and so does `httpx` for a redirect that a subclass follows. So the target must match too.
        self._mark = object()
        self.extensions = {"sdk_request": self._mark}
        # The query is not a part of it: the caller's client can have `params`, and an `auth` can sign the URL.
        self._target = (method.upper(), httpx.URL(url).copy_with(query=None))

        self._response: httpx.Response | None = None
        # Whether something had read the body when the hooks ended. `None` is before that.
        self._was_read: bool | None = None

    def forget(self, request: httpx.Request) -> None:
        """The first request hook: an error from now on is not about the last answer."""
        self._response = None
        self._was_read = None

    def keep(self, response: httpx.Response) -> None:
        """The first response hook."""
        request = response.request
        target = (request.method, request.url.copy_with(query=None))

        if request.extensions.get("sdk_request") is self._mark and target == self._target:
            self._response = response

    def end_hooks(self, response: httpx.Response) -> None:
        """The last response hook."""
        self._was_read = response.is_stream_consumed

    def to_unread(self, error: Exception) -> httpx.Response | None:
        """The kept answer, when the error is that `httpx` cannot read it. If not, `None`."""
        response = self._response

        if response is None:
            return None

        if isinstance(error, httpx.DecodingError):
            # An `auth` can use a client of its own. An error that `httpx` did not raise can have no request.
            try:
                return response if error.request is response.request else None
            except RuntimeError:
                return None

        # A hook read the body and ignored the error. Then an `auth` or a hook reads it again.
        if isinstance(error, httpx.StreamError):
            return None if _has_content(response) else response

        # `httpx` reads `Location` after the hooks, also when it does not follow it, and then sets
        # `next_request`. When a subclass follows it, `httpx` does not set that, and reads the body.
        is_location = (
            isinstance(error, (httpx.InvalidURL, httpx.RemoteProtocolError, ValueError))
            and self._was_read is response.is_stream_consumed
            and response.has_redirect_location
            and response.next_request is None
        )

        return response if is_location else None


def _has_content(response: httpx.Response) -> bool:
    try:
        response.content
    except httpx.ResponseNotRead:
        return False

    return True


def _to_async(hook: Callable[[Any], None]) -> Callable[[Any], Awaitable[None]]:
    async def run(value: Any) -> None:
        hook(value)

    return run


def _refuse_constant(name: str) -> None:
    """`json` reads `NaN` and `Infinity`, which are not JSON."""
    raise ValueError(f"{name} is not a JSON value")


def _to_unread_error(response: httpx.Response, error: Exception) -> APIError:
    """The error for an answer that `httpx` cannot read."""
    if not response.is_success:
        return APIStatusError(response)

    return APIResponseValidationError(response, [{"loc": (), "msg": f"The body cannot be read ({error})"}])


def _to_result(
    response: httpx.Response,
    cast_to: Any,
    has_body: Mapping[str, bool] | None,
    read_error: httpx.DecodingError | httpx.StreamError | None,
) -> Any:
    # With a `StreamError`, a hook or an `auth` read the body before. It can have ignored an error and not done
    # its work, such as a check of a signature. So this is never a success, also when the status has no body.
    if isinstance(read_error, httpx.StreamError):
        raise _to_unread_error(response, read_error) from read_error

    if not response.is_success:
        # Not `from None`: that hides an error that the caller was handling.
        if read_error is None:
            raise APIStatusError(response)

        raise APIStatusError(response) from read_error

    # A status that the document does not name has a body. An exact status wins over the range.
    documented = has_body or {}

    if cast_to is None or not documented.get(str(response.status_code), documented.get("2XX", True)):
        return None

    if read_error is not None:
        raise _to_unread_error(response, read_error) from read_error

    if not response.content:
        raise APIResponseValidationError(response, [{"loc": (), "msg": "The body is empty"}])

    try:
        # Not `response.json()`: it also reads UTF-16, UTF-32 and the bytes of a surrogate. `utf-8-sig` is
        # UTF-8, with or without a byte order mark.
        value = json.loads(response.content.decode("utf-8-sig"), parse_constant=_refuse_constant)
    # A `ValueError` is a body that is not JSON or not UTF-8. A `RecursionError` is one that is too deep.
    except (ValueError, RecursionError) as error:
        raise APIResponseValidationError(response, [{"loc": (), "msg": f"The body is not JSON ({error})"}]) from error

    try:
        return TypeAdapter(cast_to).validate_python(value)
    except ValidationError as error:
        raise APIResponseValidationError(response, error.errors()) from error


class _RequestArgs(TypedDict):
    """The arguments that `stream` has in both `httpx` clients."""

    method: str
    url: str
    params: dict[str, Any]
    headers: httpx.Headers
    json: object
    auth: NotRequired[httpx.Auth]
    follow_redirects: bool


class _RequestBuilder:
    """Makes the requests of one SDK client, blocking or `asyncio`, with its own base URL, headers and login.

    Each request is complete, so nothing is written to the `httpx` client that sends it.
    """

    def __init__(self, base_url: str, headers: Mapping[str, str] | None) -> None:
        url = _to_base_url(base_url)

        self._headers = _to_sent_headers(headers)
        self._url_login = httpx.BasicAuth(url.username, url.password) if url.username or url.password else None
        # `httpx` shows the URL of a request in its log and its errors, so the login is not in it.
        self._base_url = url.copy_with(userinfo=b"")

        self._check_one_login(self._headers)

    def build(
        self,
        method: str,
        path: str,
        *,
        path_params: Mapping[str, object] | None,
        query: Mapping[str, object] | None,
        headers: Mapping[str, object] | None,
        body: object,
    ) -> _RequestArgs:
        """The arguments of one request."""
        own_headers = self._headers.copy()
        own_headers.update(_to_sent_headers(_to_headers(headers)))

        self._check_one_login(own_headers)

        args: _RequestArgs = {
            "method": method,
            "url": _to_url(self._base_url, path, path_params),
            "params": _to_query(query),
            "headers": own_headers,
            "json": _to_json(body),
            # `httpx` sends a header such as `X-Api-Key` to the new host, also when that is another server.
            "follow_redirects": False,
        }

        # With no `auth` in the request, the login of the `httpx` client applies. An `auth` of `None` turns
        # off the login that a subclass such as an OAuth client adds.
        if "Authorization" in own_headers:
            # An `Auth` of its own class adds nothing. The login of the `httpx` client would replace the header.
            args["auth"] = httpx.Auth()
        elif self._url_login is not None:
            args["auth"] = self._url_login

        return args

    def _check_one_login(self, headers: httpx.Headers) -> None:
        if self._url_login is not None and "Authorization" in headers:
            raise ValueError("Give one login: the user name and password in `base_url`, or an `Authorization` header")


class SyncAPIClient:
    """A blocking client.

    `base_url` and `headers` apply to each request of this client, also with an `http_client` of your own.
    `base_url` can have a user name and a password. They are the login when there is no `Authorization` header.

    Give an `http_client` to set a proxy, a transport or a timeout. More than one SDK client can use it: an
    SDK client does not change it and does not close it. Its own headers, `auth`, `params` and cookies go
    to each SDK client that uses it, where that SDK client has none.
    """

    def __init__(
        self,
        *,
        base_url: str,
        headers: Mapping[str, str] | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._requests = _RequestBuilder(base_url, headers)
        self._owns_http = http_client is None
        self._http = httpx.Client(timeout=60.0) if http_client is None else http_client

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
        """Sends a request and returns its body as `cast_to`.

        `has_body` says which success statuses of the document have a body. The key is `200` or `2XX`.
        """
        args = self._requests.build(
            method,
            path,
            path_params=path_params,
            query=query,
            headers=headers,
            body=body,
        )
        answer = _Answer(args["method"], args["url"])
        http = _to_one_request(
            self._http, answer.forget, answer.keep, answer.end_hooks, own_cookies=not self._owns_http
        )
        read_error = None

        try:
            with http.stream(**args, extensions=answer.extensions) as response:
                # Inside the `with`: a subclass can change each error that leaves it.
                try:
                    response.read()
                except (httpx.DecodingError, httpx.StreamError) as error:
                    read_error = error
        except Exception as error:
            unread = answer.to_unread(error)

            if unread is None:
                raise

            # Never a success: the hooks or the `auth` of the caller did not end.
            raise _to_unread_error(unread, error) from error

        return _to_result(response, cast_to, has_body, read_error)

    def close(self) -> None:
        """Closes the `httpx` client that this client made. An `http_client` of your own stays open."""
        if self._owns_http:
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
        self._requests = _RequestBuilder(base_url, headers)
        self._owns_http = http_client is None
        self._http = httpx.AsyncClient(timeout=60.0) if http_client is None else http_client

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
        """Does what `SyncAPIClient.request` does."""
        args = self._requests.build(
            method,
            path,
            path_params=path_params,
            query=query,
            headers=headers,
            body=body,
        )
        answer = _Answer(args["method"], args["url"])
        http = _to_one_request(
            self._http,
            _to_async(answer.forget),
            _to_async(answer.keep),
            _to_async(answer.end_hooks),
            own_cookies=not self._owns_http,
        )
        read_error = None

        try:
            async with http.stream(**args, extensions=answer.extensions) as response:
                # Inside the `with`: a subclass can change each error that leaves it.
                try:
                    await response.aread()
                except (httpx.DecodingError, httpx.StreamError) as error:
                    read_error = error
        except Exception as error:
            unread = answer.to_unread(error)

            if unread is None:
                raise

            # Never a success: the hooks or the `auth` of the caller did not end.
            raise _to_unread_error(unread, error) from error

        return _to_result(response, cast_to, has_body, read_error)

    async def close(self) -> None:
        """Closes the `httpx` client that this client made. An `http_client` of your own stays open."""
        if self._owns_http:
            await self._http.aclose()

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *args: object) -> None:
        await self.close()
