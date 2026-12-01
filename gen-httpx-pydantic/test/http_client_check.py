"""Checks the SDK with the cookies, the subclasses, the hooks and the `auth` of the caller's `httpx` client.

Each case runs with the blocking client and with the `asyncio` one. No request leaves the process.

Run it with the folder that holds the `strict` package on the path:
    python http_client_check.py <folder>
"""

from __future__ import annotations

import asyncio
import gc
import sys
import threading
from typing import Any, AsyncIterator, Callable, Generator, Iterator

import httpx

sys.path.insert(0, sys.argv[1])

from strict._base_client import APIStatusError  # noqa: E402
from strict.client import AsyncClient, Client  # noqa: E402
from strict.types.item import Item  # noqa: E402

ITEM = b'{"id": 7}'
GZIP = {"Content-Encoding": "gzip"}

# What `httpx` sends with each request. Each other header is compared.
HTTPX_HEADERS = {"accept", "accept-encoding", "connection", "user-agent"}

Sent = tuple[str, str, dict[str, str]]


def to_sent(request: httpx.Request) -> Sent:
    headers = {name: value for name, value in request.headers.items() if name not in HTTPX_HEADERS}

    return request.method, str(request.url), headers


def to_login(user: str) -> str:
    request = next(httpx.BasicAuth(user, "pw").auth_flow(httpx.Request("GET", "https://x.test")))

    return request.headers["Authorization"]


class LoginClient(httpx.Client):
    """Adds its login only when a request has no `auth`, as an OAuth client does."""

    def stream(self, *args: Any, **kwargs: Any) -> Any:
        return super().stream(*args, **{"auth": ("oauth", "pw"), **kwargs})


class AsyncLoginClient(httpx.AsyncClient):
    def stream(self, *args: Any, **kwargs: Any) -> Any:
        return super().stream(*args, **{"auth": ("oauth", "pw"), **kwargs})


class SelfClosingClient(httpx.Client):
    def __del__(self) -> None:
        self.close()


class AsyncSelfClosingClient(httpx.AsyncClient):
    def __del__(self) -> None:
        if not self.is_closed:
            self.closing = asyncio.get_running_loop().create_task(self.aclose())


class Body(httpx.SyncByteStream, httpx.AsyncByteStream):
    """The bytes of an answer as they arrive: `httpx` decodes them when something reads them."""

    def __init__(self, content: bytes, error: Exception | None = None) -> None:
        self.content = content
        self.error = error

    def __iter__(self) -> Iterator[bytes]:
        yield self.content

        if self.error:
            raise self.error

    async def __aiter__(self) -> AsyncIterator[bytes]:
        for part in self:
            yield part


class Flavor:
    """The blocking client, or the `asyncio` one when there is a runner."""

    def __init__(self, runner: asyncio.Runner | None) -> None:
        self.runner = runner
        self.client: Any = AsyncClient if runner else Client
        self.plain: Any = httpx.AsyncClient if runner else httpx.Client
        self.login: Any = AsyncLoginClient if runner else LoginClient

    def run(self, call: Callable[[], Any]) -> Any:
        async def run() -> Any:
            return await call()

        return self.runner.run(run()) if self.runner else call()

    def to_hook(self, *, ignore: bool = False, error: Exception | None = None) -> Any:
        """A response hook that reads the body, and then raises `error`. It can ignore that it cannot read it."""

        def end(read_error: httpx.HTTPError | None) -> None:
            if read_error and not ignore:
                raise read_error

            if error:
                raise error

        async def hook_async(response: httpx.Response) -> None:
            try:
                await response.aread()
            except httpx.HTTPError as read_error:
                return end(read_error)

            end(None)

        def hook(response: httpx.Response) -> None:
            try:
                response.read()
            except httpx.HTTPError as read_error:
                return end(read_error)

            end(None)

        return hook_async if self.runner else hook


class CheckingAuth(httpx.Auth):
    """Reads the body of the answer, and then raises an error."""

    requires_response_body = True

    def __init__(self, error: Exception) -> None:
        self.error = error

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        yield request
        raise self.error


class TokenAuth(httpx.Auth):
    """Sends a request for a token, before the request of the SDK or after its answer."""

    requires_response_body = True

    def __init__(self, *, first: bool) -> None:
        self.first = first

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        if not self.first:
            yield request

        yield httpx.Request("POST", "https://token.test/token", extensions=request.extensions)
        yield request


def check_error(
    flavor: Flavor,
    wanted: type[Exception] | Exception,
    answer: Callable[[httpx.Request], httpx.Response],
    sent: Callable[[str], list[tuple[str, str]]] = lambda method: [(method, "https://a.test/items/x")],
    **settings: Any,
) -> None:
    """Checks that an error goes to the caller unchanged, for a method that returns a model and one that returns
    `None`, and that only the wanted requests were sent.
    """
    seen: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return answer(request)

    http = flavor.plain(transport=httpx.MockTransport(record), **settings)
    client = flavor.client(base_url="https://a.test", headers={"X-Api-Key": "key"}, http_client=http)

    for method, call in (("GET", client.items.get_api_items_name), ("DELETE", client.items.delete_api_items_name)):
        seen.clear()

        try:
            result = flavor.run(lambda: call("x"))
        except Exception as error:
            same = error is wanted if isinstance(wanted, Exception) else type(error) is wanted
            assert same, (wanted, repr(error))
        else:
            raise AssertionError(f"{wanted!r} became {result!r}")

        assert [(request.method, str(request.url)) for request in seen] == sent(method), seen
        # The key of the SDK client goes to its host only.
        assert all((request.headers.get("X-Api-Key") == "key") == (request.url.host == "a.test") for request in seen)


def check_hooks_and_auth(flavor: Flavor) -> None:
    """An error of a hook or an `auth` is the error that the caller gets, also when it read the body first."""
    failure = PermissionError("bad signature")

    for status in (200, 204, 401, 500):

        def readable(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status, stream=Body(b"" if status == 204 else ITEM))

        def undecodable(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status, headers=GZIP, stream=Body(b"not gzip"))

        check_error(flavor, failure, readable, event_hooks={"response": [flavor.to_hook(error=failure)]})
        check_error(flavor, failure, readable, auth=CheckingAuth(failure))
        # The check of the hook or the `auth` did not run, so this is not a success.
        check_error(
            flavor, httpx.DecodingError, undecodable, event_hooks={"response": [flavor.to_hook(error=failure)]}
        )
        check_error(flavor, httpx.DecodingError, undecodable, auth=CheckingAuth(failure))
        # The hook ignored the error, and then the SDK reads the body again.
        check_error(
            flavor, httpx.StreamConsumed, undecodable, event_hooks={"response": [flavor.to_hook(ignore=True)]}
        )


def check_token_request(flavor: Flavor) -> None:
    """An error of a request that `auth` sends is not an answer of the API."""
    timeout = httpx.ConnectTimeout("slow")

    def time_out() -> httpx.Response:
        raise timeout

    token = ("POST", "https://token.test/token")

    for first in (True, False):
        for wanted, to_answer in (
            (httpx.DecodingError, lambda: httpx.Response(200, headers=GZIP, stream=Body(b"not gzip"))),
            (httpx.DecodingError, lambda: httpx.Response(204, headers=GZIP, stream=Body(b"not gzip"))),
            (httpx.RemoteProtocolError, lambda: httpx.Response(302, headers={"Location": "http://a:port/"})),
            (timeout, time_out),
        ):
            check_error(
                flavor,
                wanted,
                lambda request: to_answer() if request.url.host == "token.test" else httpx.Response(401),
                lambda method: [token] if first else [(method, "https://a.test/items/x"), token],
                auth=TokenAuth(first=first),
            )


def check_httpx_errors(flavor: Flavor) -> None:
    """An error of `httpx` before there is a response, or of the connection, stays as it is."""
    refused = httpx.ConnectError("refused")
    broken = httpx.ReadError("the body broke")

    def refuse(request: httpx.Request) -> httpx.Response:
        raise refused

    check_error(flavor, refused, refuse)

    for status in (200, 204, 500):
        # The SDK reads this body. It is not a `DecodingError`.
        check_error(flavor, broken, lambda request: httpx.Response(status, stream=Body(b"{", broken)))

    for location, wanted in (
        ("http://a:port/", httpx.RemoteProtocolError),
        ("myapp:callback", httpx.InvalidURL),
    ):
        check_error(flavor, wanted, lambda request: httpx.Response(302, headers={"Location": location}))


def check_cookies(flavor: Flavor) -> None:
    """Cookies belong to the `httpx` client. The SDK clients that use it share them, as the README says."""
    seen: list[Sent] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(to_sent(request))

        if request.method == "DELETE":
            return httpx.Response(204, headers=[("Set-Cookie", "session=a"), ("Set-Cookie", "all=p; Domain=shared.test")])

        return httpx.Response(200 if "session=a" in request.headers.get("Cookie", "") else 401, content=ITEM)

    http = flavor.plain(transport=httpx.MockTransport(answer))
    a = flavor.client(base_url="https://a.shared.test", headers={"X-Api-Key": "a"}, http_client=http)

    # The DELETE is the login, and the GET needs its cookie.
    assert flavor.run(lambda: a.items.delete_api_items_name("login")) is None
    assert seen == [("DELETE", "https://a.shared.test/items/login", {"host": "a.shared.test", "x-api-key": "a"})]
    assert flavor.run(lambda: a.items.get_api_items_name("x")) == Item(id=7)

    for base_url, host, cookies in (
        # The same host shares both cookies.
        ("https://a.shared.test", "a.shared.test", {"session=a", "all=p"}),
        # A host of the same parent domain shares only the cookie of that domain.
        ("https://b.shared.test", "b.shared.test", {"all=p"}),
        # An unrelated host gets none.
        ("https://other.test", "other.test", set()),
    ):
        client = flavor.client(base_url=base_url, headers={"X-Api-Key": "b"}, http_client=http)
        seen.clear()

        # The answer is a 401 for a request that does not have the session.
        try:
            result = flavor.run(lambda: client.items.get_api_items_name("x"))
        except APIStatusError as error:
            result = error.status_code

        assert result == (Item(id=7) if "session=a" in cookies else 401), result

        method, url, headers = seen[0]
        cookie = headers.pop("cookie", "")
        assert (method, url) == ("GET", f"{base_url}/items/x") and len(seen) == 1, seen
        assert headers == {"host": host, "x-api-key": "b"}, headers
        assert set(filter(None, cookie.split("; "))) == cookies, cookie

    # Another `httpx` client has a cookie session of its own.
    own = flavor.client(
        base_url="https://a.shared.test", http_client=flavor.plain(transport=httpx.MockTransport(answer))
    )
    seen.clear()
    assert flavor.run(lambda: own.items.delete_api_items_name("login")) is None
    assert seen == [("DELETE", "https://a.shared.test/items/login", {"host": "a.shared.test"})], seen


def check_login_subclass(flavor: Flavor) -> None:
    """A login that a subclass adds in `stream` applies when the SDK client has none."""
    seen: list[Sent] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(to_sent(request))
        return httpx.Response(200, content=ITEM)

    http = flavor.login(transport=httpx.MockTransport(answer))

    for base_url, headers, host, login in (
        ("https://a.test", {}, "a.test", to_login("oauth")),
        ("https://b.test", {"authorization": "Bearer B"}, "b.test", "Bearer B"),
        ("https://url:pw@c.test", {}, "c.test", to_login("url")),
    ):
        seen.clear()
        client = flavor.client(base_url=base_url, headers=headers, http_client=http)
        assert flavor.run(lambda: client.items.get_api_items_name("x")) == Item(id=7)
        assert seen == [("GET", f"https://{host}/items/x", {"host": host, "authorization": login})], seen


def check_self_closing() -> None:
    """A subclass that closes itself when it is deleted stays open, while requests run at the same time."""
    started, release = threading.Event(), threading.Event()
    seen: list[Sent] = []
    closed: list[str] = []

    class Pool(httpx.BaseTransport):
        def handle_request(self, request: httpx.Request) -> httpx.Response:
            seen.append(to_sent(request))

            if request.url.host == "a.test":
                started.set()
                assert release.wait(10)

            if closed:
                raise httpx.ReadError("the pool is closed")

            return httpx.Response(200, content=ITEM)

        def close(self) -> None:
            closed.append("closed")

    http = SelfClosingClient(transport=Pool())
    a = Client(base_url="https://a.test", headers={"X-Api-Key": "a"}, http_client=http)
    results: list[Item] = []
    slow = threading.Thread(target=lambda: results.append(a.items.get_api_items_name("slow")))
    slow.start()

    try:
        assert started.wait(10)

        with Client(base_url="https://b.test", headers={"X-Api-Key": "b"}, http_client=http) as b:
            assert b.items.get_api_items_name("quick") == Item(id=7)

        del b
        gc.collect()
    finally:
        release.set()
        slow.join()

    assert results == [Item(id=7)] and closed == [] and not http.is_closed, (results, closed)
    assert seen == [
        ("GET", "https://a.test/items/slow", {"host": "a.test", "x-api-key": "a"}),
        ("GET", "https://b.test/items/quick", {"host": "b.test", "x-api-key": "b"}),
    ], seen


async def check_self_closing_async() -> None:
    started, release = asyncio.Event(), asyncio.Event()
    seen: list[Sent] = []
    closed: list[str] = []

    class Pool(httpx.AsyncBaseTransport):
        async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
            seen.append(to_sent(request))

            if request.url.host == "a.test":
                started.set()
                await release.wait()

            if closed:
                raise httpx.ReadError("the pool is closed")

            return httpx.Response(200, content=ITEM)

        async def aclose(self) -> None:
            closed.append("closed")

    http = AsyncSelfClosingClient(transport=Pool())
    a = AsyncClient(base_url="https://a.test", headers={"X-Api-Key": "a"}, http_client=http)

    async with asyncio.timeout(10):
        slow = asyncio.create_task(a.items.get_api_items_name("slow"))
        await started.wait()

        async with AsyncClient(base_url="https://b.test", headers={"X-Api-Key": "b"}, http_client=http) as b:
            assert await b.items.get_api_items_name("quick") == Item(id=7)

        del b
        gc.collect()
        # A task that closes the pool would run here.
        await asyncio.sleep(0.01)
        release.set()

        assert await slow == Item(id=7) and closed == [] and not http.is_closed, closed

    assert seen == [
        ("GET", "https://a.test/items/slow", {"host": "a.test", "x-api-key": "a"}),
        ("GET", "https://b.test/items/quick", {"host": "b.test", "x-api-key": "b"}),
    ], seen

    # Before the loop ends: `__del__` needs it.
    await http.aclose()


check_self_closing()
asyncio.run(check_self_closing_async())

with asyncio.Runner() as runner:
    for flavor in (Flavor(None), Flavor(runner)):
        check_cookies(flavor)
        check_login_subclass(flavor)
        check_hooks_and_auth(flavor)
        check_token_request(flavor)
        check_httpx_errors(flavor)

print("ok")
