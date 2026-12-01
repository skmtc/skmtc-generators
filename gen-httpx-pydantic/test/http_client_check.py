"""Checks the SDK with the subclasses, the hooks and the `auth` that an `httpx` client can have.

Each case runs with the blocking client and with the `asyncio` one. No request leaves the process.

Run it with the folder that holds the `strict` package on the path:
    python http_client_check.py <folder>
"""

from __future__ import annotations

import asyncio
import gc
import sys
import threading
from contextlib import asynccontextmanager, contextmanager
from functools import partial
from typing import Any, AsyncIterator, Callable, Generator, Iterator

import httpx

sys.path.insert(0, sys.argv[1])

from strict._base_client import APIResponseValidationError, APIStatusError  # noqa: E402
from strict.client import AsyncClient, Client  # noqa: E402
from strict.types.item import Item  # noqa: E402

ITEM = b'{"id": 7}'
LOGIN = httpx.BasicAuth("oauth", "pw")


class LoginClient(httpx.Client):
    """Adds its login only when a request has no `auth`, as an OAuth client does."""

    def stream(self, *args: Any, **kwargs: Any) -> Any:
        return super().stream(*args, **{"auth": LOGIN, **kwargs})


class AsyncLoginClient(httpx.AsyncClient):
    def stream(self, *args: Any, **kwargs: Any) -> Any:
        return super().stream(*args, **{"auth": LOGIN, **kwargs})


class SelfClosingClient(httpx.Client):
    def __del__(self) -> None:
        self.close()


class AsyncSelfClosingClient(httpx.AsyncClient):
    def __del__(self) -> None:
        if not self.is_closed:
            self.closing = asyncio.get_running_loop().create_task(self.aclose())


class OwnAttributes:
    """Reads an attribute of its own in `__getattr__`, and refuses a subclass."""

    def __init__(self, **settings: Any) -> None:
        self.extra = {"team": "team"}
        super().__init__(**settings)

    def __getattr__(self, name: str) -> str:
        if name in self.extra:
            return self.extra[name]

        raise AttributeError(name)


class OwnAttributesClient(OwnAttributes, httpx.Client):
    def __init_subclass__(cls) -> None:
        raise AssertionError("a subclass was registered")


class AsyncOwnAttributesClient(OwnAttributes, httpx.AsyncClient):
    def __init_subclass__(cls) -> None:
        raise AssertionError("a subclass was registered")


class Body(httpx.SyncByteStream, httpx.AsyncByteStream):
    """The bytes of an answer as they arrive: `httpx` decodes them when something reads them."""

    def __init__(self, content: bytes) -> None:
        self.content = content

    def __iter__(self) -> Iterator[bytes]:
        yield self.content

    async def __aiter__(self) -> AsyncIterator[bytes]:
        yield self.content


class Flavor:
    """The blocking client, or the `asyncio` one when there is a runner."""

    def __init__(self, runner: asyncio.Runner | None) -> None:
        self.runner = runner
        self.client: Any = AsyncClient if runner else Client
        self.plain: Any = httpx.AsyncClient if runner else httpx.Client
        self.login: Any = AsyncLoginClient if runner else LoginClient
        self.own_attributes: Any = AsyncOwnAttributesClient if runner else OwnAttributesClient

    def run(self, call: Callable[[], Any]) -> Any:
        async def run() -> Any:
            return await call()

        return self.runner.run(run()) if self.runner else call()

    def to_hook(self, hook: Callable[[httpx.Response], Any]) -> Any:
        async def hook_async(response: httpx.Response) -> None:
            hook(response)

        return hook_async if self.runner else hook

    def to_read_hook(self) -> Any:
        """A hook that reads the body, as a hook that logs it does."""

        async def read_async(response: httpx.Response) -> None:
            await response.aread()

        def read(response: httpx.Response) -> None:
            response.read()

        return read_async if self.runner else read

    def to_ignoring_hook(self) -> Any:
        """A hook that reads the body, and ignores an error of `httpx`."""

        async def read_async(response: httpx.Response) -> None:
            try:
                await response.aread()
            except httpx.HTTPError:
                pass

        def read(response: httpx.Response) -> None:
            try:
                response.read()
            except httpx.HTTPError:
                pass

        return read_async if self.runner else read


def expect(error_type: type[Exception], flavor: Flavor, call: Callable[[], Any]) -> Any:
    try:
        flavor.run(call)
    except Exception as error:
        assert type(error) is error_type, repr(error)
        return error

    raise AssertionError(f"no {error_type.__name__}")


def check_login_subclass(flavor: Flavor) -> None:
    """A login that a subclass adds applies when the SDK client has none. The cookies stay apart."""
    seen: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(
            200, content=ITEM, headers={"Set-Cookie": f"session={request.url.host}; Domain=shared.test"}
        )

    http = flavor.login(transport=httpx.MockTransport(answer), cookies={"caller": "c"})
    oauth = next(LOGIN.auth_flow(httpx.Request("GET", "https://x.test"))).headers["Authorization"]
    url = next(httpx.BasicAuth("url", "pw").auth_flow(httpx.Request("GET", "https://x.test"))).headers["Authorization"]

    for base_url, headers, login in (
        ("https://a.shared.test", {}, oauth),
        ("https://b.shared.test", {"authorization": "Bearer B"}, "Bearer B"),
        ("https://url:pw@c.shared.test", {}, url),
    ):
        client = flavor.client(base_url=base_url, headers=headers, http_client=http)

        # Twice, so that a cookie of the first call would go out with the second one.
        for _ in range(2):
            assert flavor.run(lambda: client.items.get_api_items_name("x")) == Item(id=7)
            assert seen[-1].url.host == base_url.split("//")[1].split("@")[-1]
            assert seen[-1].headers["Authorization"] == login, seen[-1].headers
            assert seen[-1].headers["Cookie"] == "caller=c", seen[-1].headers["Cookie"]
            assert dict(http.cookies) == {"caller": "c"}, dict(http.cookies)
            assert http.event_hooks == {"request": [], "response": []}


def check_own_attributes(flavor: Flavor) -> None:
    http = flavor.own_attributes(transport=httpx.MockTransport(lambda request: httpx.Response(200, content=ITEM)))
    client = flavor.client(base_url="https://a.test", http_client=http)

    assert flavor.run(lambda: client.items.get_api_items_name("x")) == Item(id=7)
    assert http.team == "team"


def check_self_closing() -> None:
    """Deleting the object of B's request does not close the connections that A's request uses."""
    started, release = threading.Event(), threading.Event()
    closed: list[str] = []

    class Pool(httpx.BaseTransport):
        def handle_request(self, request: httpx.Request) -> httpx.Response:
            if request.url.host == "a.test":
                started.set()
                assert release.wait(10)

            if closed:
                raise httpx.ReadError("the pool is closed")

            return httpx.Response(200, content=ITEM)

        def close(self) -> None:
            closed.append("closed")

    http = SelfClosingClient(transport=Pool())
    a = Client(base_url="https://a.test", http_client=http)
    b = Client(base_url="https://b.test", http_client=http)
    results: list[Item] = []
    slow = threading.Thread(target=lambda: results.append(a.items.get_api_items_name("slow")))
    slow.start()

    try:
        assert started.wait(10)
        assert b.items.get_api_items_name("quick") == Item(id=7)
        gc.collect()
    finally:
        release.set()
        slow.join()

    assert results == [Item(id=7)] and closed == [], (results, closed)

    # The client of the caller can still close them.
    http.close()
    assert closed == ["closed"], closed


async def check_self_closing_async() -> None:
    started, release = asyncio.Event(), asyncio.Event()
    closed: list[str] = []

    class Pool(httpx.AsyncBaseTransport):
        async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
            if request.url.host == "a.test":
                started.set()
                await release.wait()

            if closed:
                raise httpx.ReadError("the pool is closed")

            return httpx.Response(200, content=ITEM)

        async def aclose(self) -> None:
            closed.append("closed")

    http = AsyncSelfClosingClient(transport=Pool())
    a = AsyncClient(base_url="https://a.test", http_client=http)
    b = AsyncClient(base_url="https://b.test", http_client=http)

    async with asyncio.timeout(10):
        slow = asyncio.create_task(a.items.get_api_items_name("slow"))
        await started.wait()
        assert await b.items.get_api_items_name("quick") == Item(id=7)
        gc.collect()
        # A task that closes the pool would run here.
        await asyncio.sleep(0.01)
        release.set()

        assert await slow == Item(id=7) and closed == [], closed

    # The client of the caller can still close them.
    await http.aclose()
    assert closed == ["closed"], closed


def check_location(flavor: Flavor) -> None:
    """A redirect whose `Location` `httpx` cannot read is an `APIStatusError`, with the response."""
    for location in (
        "http://a:port/",
        "urn:ietf:wg:oauth:2.0:oob",
        "myapp:callback",
        "https://xn--zz.test/",
        "https://other.test/new",
    ):
        for status in (301, 302, 303, 307, 308):
            seen: list[httpx.Request] = []

            def answer(request: httpx.Request) -> httpx.Response:
                seen.append(request)
                return httpx.Response(status, headers={"Location": location})

            # The `params` change the query of the request.
            http = flavor.plain(
                transport=httpx.MockTransport(answer), follow_redirects=True, params={"trace": "1"}
            )
            given = flavor.client(base_url="https://a.test", headers={"X-Api-Key": "key"}, http_client=http)
            # A client that the SDK made, with a fake transport.
            own = flavor.client(base_url="https://a.test", headers={"X-Api-Key": "key"})
            own._http = flavor.plain(transport=httpx.MockTransport(answer))

            for client in (given, own):
                for call in (client.items.get_api_items_name, client.items.delete_api_items_name):
                    seen.clear()
                    error = expect(APIStatusError, flavor, lambda: call("x"))
                    assert error.response.status_code == status and error.response.is_closed
                    assert error.response.headers["Location"] == location
                    assert error.response.request is seen[0]
                    assert [(request.url.host, request.headers["X-Api-Key"]) for request in seen] == [
                        ("a.test", "key")
                    ]
                    assert (error.__cause__ is None) == (location == "https://other.test/new"), repr(error.__cause__)

                # A path that has a query, from a call by hand.
                expect(APIStatusError, flavor, lambda: client.request("get", "/x?a=b", cast_to=None))

            assert http.event_hooks == {"request": [], "response": []}


class ReadingAuth(httpx.Auth):
    requires_response_body = True


class FailingAuth(httpx.Auth):
    """An `auth` that fails after the answer, while it gets a new login."""

    def __init__(self, error: Exception) -> None:
        self.error = error

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        yield request
        raise self.error


def check_undecodable(flavor: Flavor) -> None:
    """A body that a hook or an `auth` reads first, and that `httpx` cannot decode, gives the error of the SDK."""
    gzip = {"Content-Encoding": "gzip"}

    for settings in ({"event_hooks": {"response": [flavor.to_read_hook()]}}, {"auth": ReadingAuth()}, {}):
        for status, wanted in ((200, APIResponseValidationError), (302, APIStatusError), (500, APIStatusError)):

            def answer(request: httpx.Request) -> httpx.Response:
                return httpx.Response(status, headers={**gzip, "Location": "/new"}, stream=Body(b"not gzip"))

            http = flavor.plain(transport=httpx.MockTransport(answer), **settings)
            client = flavor.client(base_url="https://a.test", http_client=http)
            error = expect(wanted, flavor, lambda: client.items.get_api_items_name("x"))
            assert error.response.status_code == status and error.response.is_closed
            assert isinstance(error.__cause__, httpx.DecodingError), repr(error.__cause__)

            # A method that the caller replaced sends with the client of the caller, so the hooks do not run.
            if not settings:
                http.stream = partial(http.stream)
                error = expect(wanted, flavor, lambda: client.items.get_api_items_name("x"))
                assert error.response.status_code == status


class TokenAuth(httpx.Auth):
    """Sends a request for a token, before the request of the SDK or after its answer."""

    def __init__(self, *, first: bool, copies_extensions: bool) -> None:
        self.first = first
        self.copies_extensions = copies_extensions

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        # An `auth` copies them to get the timeout.
        extensions = request.extensions if self.copies_extensions else {"timeout": request.extensions["timeout"]}

        if not self.first:
            yield request

        yield httpx.Request("POST", "https://token.test/token", extensions=extensions)
        yield request


def check_token_request(flavor: Flavor) -> None:
    """A fault in the answer to a token request of `auth` is not an answer of the API, and never a success."""
    gzip = {"Content-Encoding": "gzip"}

    for first in (True, False):
        for copies_extensions in (True, False):
            for status, headers, body, wanted in (
                (200, gzip, b"not gzip", httpx.DecodingError),
                (204, gzip, b"not gzip", httpx.DecodingError),
                (302, {"Location": "http://a:port/"}, b"", httpx.RemoteProtocolError),
                (302, {"Location": "myapp:callback"}, b"", httpx.InvalidURL),
            ):
                seen: list[tuple[str, str]] = []

                def answer(request: httpx.Request) -> httpx.Response:
                    seen.append((request.method, request.url.host))

                    if request.url.host == "token.test":
                        return httpx.Response(status, headers=headers, stream=Body(body))

                    return httpx.Response(401)

                auth = TokenAuth(first=first, copies_extensions=copies_extensions)
                auth.requires_response_body = True
                http = flavor.plain(transport=httpx.MockTransport(answer), auth=auth)
                client = flavor.client(base_url="https://a.test", http_client=http)

                for method, call in (
                    ("GET", client.items.get_api_items_name),
                    ("DELETE", client.items.delete_api_items_name),
                ):
                    seen.clear()
                    expect(wanted, flavor, lambda: call("x"))
                    token = ("POST", "token.test")
                    assert seen == ([token] if first else [(method, "a.test"), token]), seen


class ProbingAuth(httpx.Auth):
    """Sends a request of its own to the URL of the SDK's request, and reads its answer."""

    requires_response_body = True

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        yield httpx.Request(request.method, request.url, extensions={"timeout": request.extensions["timeout"]})
        yield request


def check_auth_requests(flavor: Flavor) -> None:
    """Two more errors of a request of `auth` that are not about the answer of the API."""

    def undecodable(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, headers={"Content-Encoding": "gzip"}, stream=Body(b"not gzip"))

    http = flavor.plain(transport=httpx.MockTransport(undecodable), auth=ProbingAuth())
    client = flavor.client(base_url="https://a.test", http_client=http)
    expect(httpx.DecodingError, flavor, lambda: client.items.delete_api_items_name("x"))

    # `httpx` reads the answer of the API before the `auth` sends its next request. A hook ignored that it
    # cannot be read, so this is an error for that answer, and the request for a token is not sent.
    seen: list[str] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request.url.host)
        return undecodable(request)

    hooks = {"response": [flavor.to_ignoring_hook()]}
    auth = TokenAuth(first=False, copies_extensions=False)
    http = flavor.plain(transport=httpx.MockTransport(record), auth=auth, event_hooks=hooks)
    client = flavor.client(base_url="https://a.test", http_client=http)
    expect(APIResponseValidationError, flavor, lambda: client.items.delete_api_items_name("x"))
    assert seen == ["a.test"], seen


class RetryingClient(httpx.Client):
    def send(self, *args: Any, **kwargs: Any) -> httpx.Response:
        super().send(*args, **kwargs).close()
        return super().send(*args, **kwargs)


class AsyncRetryingClient(httpx.AsyncClient):
    async def send(self, *args: Any, **kwargs: Any) -> httpx.Response:
        await (await super().send(*args, **kwargs)).aclose()
        return await super().send(*args, **kwargs)


def check_retry(flavor: Flavor) -> None:
    """A subclass sends again after an answer that cannot be read. An error of the second try is its own."""
    http_class: Any = AsyncRetryingClient if flavor.runner else RetryingClient

    for failure in (httpx.StreamConsumed(), httpx.ConnectTimeout("slow")):
        answers = [httpx.Response(503, headers={"Content-Encoding": "gzip"}, stream=Body(b"not gzip"))]

        def answer(request: httpx.Request) -> httpx.Response:
            if answers:
                return answers.pop()

            raise failure

        hooks = {"response": [flavor.to_ignoring_hook()]}
        http = http_class(transport=httpx.MockTransport(answer), event_hooks=hooks)
        client = flavor.client(base_url="https://a.test", http_client=http)
        assert expect(type(failure), flavor, lambda: client.items.delete_api_items_name("x")) is failure


def check_followed_redirect(flavor: Flavor) -> None:
    """A subclass can follow redirects. An error of the next request, or of a body, is not a wrong `Location`."""

    class Following(flavor.plain):
        def send(self, *args: Any, **kwargs: Any) -> Any:
            return super().send(*args, **{**kwargs, "follow_redirects": True})

    class Broken(Body):
        def __iter__(self) -> Iterator[bytes]:
            raise httpx.RemoteProtocolError("the body broke")
            yield b""

        async def __aiter__(self) -> AsyncIterator[bytes]:
            raise httpx.RemoteProtocolError("the body broke")
            yield b""

    def to_next(error: Exception) -> Callable[[httpx.Request], httpx.Response]:
        def answer(request: httpx.Request) -> httpx.Response:
            if request.url.host == "a.test":
                return httpx.Response(307, headers={"Location": "https://other.test/new"})

            raise error

        return answer

    def loop(request: httpx.Request) -> httpx.Response:
        return httpx.Response(307, headers={"Location": str(request.url)})

    def break_body(request: httpx.Request) -> httpx.Response:
        return httpx.Response(307, headers={"Location": "https://other.test/new"}, stream=Broken(b""))

    for answer, wanted in (
        (to_next(httpx.ConnectTimeout("slow")), httpx.ConnectTimeout),
        (to_next(httpx.RemoteProtocolError("broken")), httpx.RemoteProtocolError),
        (loop, httpx.TooManyRedirects),
        (break_body, httpx.RemoteProtocolError),
    ):
        http = Following(transport=httpx.MockTransport(answer))
        client = flavor.client(base_url="https://a.test", http_client=http)

        for call in (client.items.get_api_items_name, client.items.delete_api_items_name):
            expect(wanted, flavor, lambda: call("x"))

    # The answer to the next request has the mark of the SDK's request, and is not its answer.
    def undecodable(request: httpx.Request) -> httpx.Response:
        if request.url.host == "a.test":
            return httpx.Response(307, headers={"Location": "https://other.test/new"})

        return httpx.Response(200, headers={"Content-Encoding": "gzip"}, stream=Body(b"not gzip"))

    http = Following(
        transport=httpx.MockTransport(undecodable), event_hooks={"response": [flavor.to_read_hook()]}
    )
    client = flavor.client(base_url="https://a.test", http_client=http)
    expect(httpx.DecodingError, flavor, lambda: client.items.delete_api_items_name("x"))

    # A request hook of the caller fails for the next request. The answer before it is a redirect.
    failure = httpx.InvalidURL("caller")

    def refuse(request: Any) -> None:
        if request.url.host == "other.test":
            raise failure

    http = Following(
        transport=httpx.MockTransport(undecodable), event_hooks={"request": [flavor.to_hook(refuse)]}
    )
    client = flavor.client(base_url="https://a.test", http_client=http)
    assert expect(httpx.InvalidURL, flavor, lambda: client.items.delete_api_items_name("x")) is failure


class CheckingAuth(httpx.Auth):
    """Reads the body, and then refuses the answer."""

    requires_response_body = True

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        yield request
        raise PermissionError("bad signature")


def check_refused_answer(flavor: Flavor) -> None:
    """A hook or an `auth` that refuses the answer is not skipped when the body cannot be decoded."""

    async def refuse_async(response: httpx.Response) -> None:
        await response.aread()
        raise PermissionError("bad signature")

    def refuse(response: httpx.Response) -> None:
        response.read()
        raise PermissionError("bad signature")

    hook = refuse_async if flavor.runner else refuse

    for settings in ({"event_hooks": {"response": [hook]}}, {"auth": CheckingAuth()}):
        for status, headers, body, wanted in (
            (204, {}, b"", PermissionError),
            (200, {"Content-Encoding": "gzip"}, b"not gzip", APIResponseValidationError),
            (204, {"Content-Encoding": "gzip"}, b"not gzip", APIResponseValidationError),
            (500, {"Content-Encoding": "gzip"}, b"not gzip", APIStatusError),
        ):

            def answer(request: httpx.Request) -> httpx.Response:
                return httpx.Response(status, headers=headers, stream=Body(body))

            http = flavor.plain(transport=httpx.MockTransport(answer), **settings)
            client = flavor.client(base_url="https://a.test", http_client=http)
            error = expect(wanted, flavor, lambda: client.items.delete_api_items_name("x"))

            if wanted is not PermissionError:
                assert error.response.status_code == status
                assert isinstance(error.__cause__, httpx.DecodingError), repr(error.__cause__)


def check_ignored_read_error(flavor: Flavor) -> None:
    """A hook that ignores its read error gives the error of the SDK, and never a success."""
    hooks = {"response": [flavor.to_ignoring_hook()]}

    # With `ReadingAuth`, the second read is before `stream` returns.
    for settings in ({}, {"auth": ReadingAuth()}):
        for status, wanted in (
            (200, APIResponseValidationError),
            (204, APIResponseValidationError),
            (500, APIStatusError),
        ):

            def answer(request: httpx.Request) -> httpx.Response:
                return httpx.Response(status, headers={"Content-Encoding": "gzip"}, stream=Body(b"not gzip"))

            http = flavor.plain(transport=httpx.MockTransport(answer), event_hooks=hooks, **settings)
            client = flavor.client(base_url="https://a.test", http_client=http)

            for call in (client.items.get_api_items_name, client.items.delete_api_items_name):
                error = expect(wanted, flavor, lambda: call("x"))
                assert error.response.status_code == status
                assert isinstance(error.__cause__, httpx.StreamConsumed), repr(error.__cause__)

    # A hook that read the body and then misuses the stream has a fault of its own.
    async def misuse_async(response: httpx.Response) -> None:
        await response.aread()
        async for _ in response.aiter_raw():
            pass

    def misuse(response: httpx.Response) -> None:
        response.read()
        for _ in response.iter_raw():
            pass

    http = flavor.plain(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, stream=Body(ITEM))),
        event_hooks={"response": [misuse_async if flavor.runner else misuse]},
    )
    client = flavor.client(base_url="https://a.test", http_client=http)
    expect(httpx.StreamConsumed, flavor, lambda: client.items.get_api_items_name("x"))


class ApiDown(Exception):
    """The error that a subclass raises for each error of `httpx`."""


class ChangingClient(httpx.Client):
    @contextmanager
    def stream(self, *args: Any, **kwargs: Any) -> Iterator[httpx.Response]:
        try:
            with super().stream(*args, **kwargs) as response:
                yield response
        except httpx.HTTPError as error:
            raise ApiDown from error


class AsyncChangingClient(httpx.AsyncClient):
    @asynccontextmanager
    async def stream(self, *args: Any, **kwargs: Any) -> AsyncIterator[httpx.Response]:
        try:
            async with super().stream(*args, **kwargs) as response:
                yield response
        except httpx.HTTPError as error:
            raise ApiDown from error


def check_changed_errors(flavor: Flavor) -> None:
    """A subclass that changes the errors of `httpx` does not hide a body that the SDK cannot read."""
    http_class: Any = AsyncChangingClient if flavor.runner else ChangingClient

    for status, wanted in ((200, APIResponseValidationError), (500, APIStatusError)):

        def answer(request: httpx.Request) -> httpx.Response:
            return httpx.Response(status, headers={"Content-Encoding": "gzip"}, stream=Body(b"not gzip"))

        http = http_class(transport=httpx.MockTransport(answer))
        client = flavor.client(base_url="https://a.test", http_client=http)
        error = expect(wanted, flavor, lambda: client.items.get_api_items_name("x"))
        assert error.response.status_code == status
        assert isinstance(error.__cause__, httpx.DecodingError), repr(error.__cause__)


class TwoRequestsAuth(httpx.Auth):
    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        yield request
        yield request


def check_second_answer(flavor: Flavor) -> None:
    """A hook fails for the second answer of an `auth`. The hooks of the first answer ended."""
    answers: list[httpx.Response] = []
    failure = ValueError("caller")

    def fail(response: httpx.Response) -> None:
        answers.append(response)

        if len(answers) == 2:
            raise failure

    transport = httpx.MockTransport(lambda request: httpx.Response(302, headers={"Location": "/new"}))
    http = flavor.plain(
        transport=transport, auth=TwoRequestsAuth(), event_hooks={"response": [flavor.to_hook(fail)]}
    )
    client = flavor.client(base_url="https://a.test", http_client=http)
    assert expect(ValueError, flavor, lambda: client.items.get_api_items_name("x")) is failure


def check_other_errors(flavor: Flavor) -> None:
    """An error that is not about the answer stays as it is, also after an answer that is a redirect."""
    token_request = httpx.Request("POST", "https://token.test")

    for status, headers in ((200, {}), (302, {"Location": "/new"}), (401, {})):
        transport = httpx.MockTransport(lambda request: httpx.Response(status, headers=headers, content=ITEM))

        for failure in (
            ValueError("caller"),
            httpx.InvalidURL("caller"),
            httpx.RemoteProtocolError("caller"),
            httpx.DecodingError("caller"),
            httpx.DecodingError("caller", request=token_request),
        ):

            def fail(response: httpx.Response) -> None:
                raise failure

            for settings in ({"event_hooks": {"response": [flavor.to_hook(fail)]}}, {"auth": FailingAuth(failure)}):
                http = flavor.plain(transport=transport, **settings)
                client = flavor.client(base_url="https://a.test", http_client=http)
                assert expect(type(failure), flavor, lambda: client.items.get_api_items_name("x")) is failure

    # The transport fails, so there is no answer.
    for error_type in (httpx.ConnectError, httpx.DecodingError):

        def refuse(request: httpx.Request) -> httpx.Response:
            raise error_type("refused", request=request)

        http = flavor.plain(transport=httpx.MockTransport(refuse))
        client = flavor.client(base_url="https://a.test", http_client=http)
        expect(error_type, flavor, lambda: client.items.get_api_items_name("x"))


def check_hooks(flavor: Flavor) -> None:
    """The caller's hooks run once for each request, and nothing is added to them."""
    calls: list[str] = []
    hooks = {
        "request": [flavor.to_hook(lambda request: calls.append("request"))],
        "response": [flavor.to_hook(lambda response: calls.append("response"))],
    }
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=ITEM))
    http = flavor.plain(transport=transport, event_hooks=hooks)
    client = flavor.client(base_url="https://a.test", http_client=http)

    for _ in range(2):
        calls.clear()
        assert flavor.run(lambda: client.items.get_api_items_name("x")) == Item(id=7)
        assert calls == ["request", "response"], calls
        assert http.event_hooks == hooks


def check_made_client(flavor: Flavor) -> None:
    """An `httpx` client that the SDK client made keeps the cookies, and `close` closes it after a request."""
    cookies: list[str | None] = []

    def answer(request: httpx.Request) -> httpx.Response:
        cookies.append(request.headers.get("Cookie"))
        return httpx.Response(200, content=ITEM, headers={"Set-Cookie": "session=own"})

    client = flavor.client(base_url="https://a.test")
    client._http = flavor.plain(transport=httpx.MockTransport(answer))

    for _ in range(2):
        assert flavor.run(lambda: client.items.get_api_items_name("x")) == Item(id=7)

    assert cookies == [None, "session=own"], cookies
    assert client._http.event_hooks == {"request": [], "response": []}

    flavor.run(client.close)
    assert client._http.is_closed
    assert "closed" in str(expect(RuntimeError, flavor, lambda: client.items.get_api_items_name("x")))


check_self_closing()
asyncio.run(check_self_closing_async())

with asyncio.Runner() as runner:
    for flavor in (Flavor(None), Flavor(runner)):
        check_login_subclass(flavor)
        check_own_attributes(flavor)
        check_location(flavor)
        check_undecodable(flavor)
        check_token_request(flavor)
        check_auth_requests(flavor)
        check_retry(flavor)
        check_followed_redirect(flavor)
        check_refused_answer(flavor)
        check_ignored_read_error(flavor)
        check_changed_errors(flavor)
        check_second_answer(flavor)
        check_other_errors(flavor)
        check_hooks(flavor)
        check_made_client(flavor)

print("ok")
