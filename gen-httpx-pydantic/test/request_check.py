"""Checks each request that the pet store SDK sends, with a fake transport.

Each check runs with the blocking client and with the `asyncio` client. It
reads the exact host, path and headers of each request that the transport
gets. The hosts end with `.test`, and no login here is a real one.

Run it with the folder that holds the `petstore` package on the path:
    python request_check.py <folder>
"""

from __future__ import annotations

import asyncio
import base64
import gc
import inspect
import sys
import threading
from contextlib import asynccontextmanager, contextmanager
from dataclasses import dataclass
from typing import Any, AsyncIterator, Callable, Iterator

import httpx

sys.path.insert(0, sys.argv[1])

from petstore._base_client import APIResponseValidationError, APIStatusError  # noqa: E402
from petstore.client import AsyncClient, Client  # noqa: E402

A = {"Authorization": "Bearer A", "X-Api-Key": "key-a"}
B = {"Authorization": "Bearer B", "X-Api-Key": "key-b"}


def basic(login: str) -> str:
    return "Basic " + base64.b64encode(login.encode()).decode()


class Server:
    """A fake server. It keeps each request, and names the pet of an answer after the host of the request."""

    def __init__(self, respond: Callable[[httpx.Request], httpx.Response] | None = None) -> None:
        self.seen: list[httpx.Request] = []
        self.respond = respond

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)

        if self.respond is not None:
            return self.respond(request)

        if request.method == "DELETE":
            return httpx.Response(204)

        return httpx.Response(200, json={"id": 7, "name": request.url.host})

    def logins(self) -> list[tuple[str, str | None, str | None]]:
        """The host, the `Authorization` header and the `X-Api-Key` header of each request."""
        return [
            (request.url.host, request.headers.get("authorization"), request.headers.get("x-api-key"))
            for request in self.seen
        ]


class ClosingClient(httpx.Client):
    """A client that closes itself when it is deleted."""

    def __del__(self) -> None:
        self.close()


class ClosingAsyncClient(httpx.AsyncClient):
    """An `asyncio` client that closes itself when it is deleted."""

    def __del__(self) -> None:
        try:
            asyncio.get_running_loop().create_task(self.aclose())
        except RuntimeError:
            pass


class SignedClient(httpx.Client):
    """A client that adds its login in `stream`."""

    @contextmanager
    def stream(self, method: str, url: Any, **kwargs: Any) -> Iterator[httpx.Response]:
        headers = httpx.Headers(kwargs.pop("headers", None))
        headers["X-Signature"] = "signed"

        with super().stream(method, url, headers=headers, **kwargs) as response:
            yield response


class SignedAsyncClient(httpx.AsyncClient):
    @asynccontextmanager
    async def stream(self, method: str, url: Any, **kwargs: Any) -> AsyncIterator[httpx.Response]:
        headers = httpx.Headers(kwargs.pop("headers", None))
        headers["X-Signature"] = "signed"

        async with super().stream(method, url, headers=headers, **kwargs) as response:
            yield response


def overlap_threads(server: Server, parties: int) -> tuple[Any, Any]:
    """A transport handler that answers only when `parties` requests are in it, and what runs the calls in threads."""
    barrier = threading.Barrier(parties)

    def handler(request: httpx.Request) -> httpx.Response:
        response = server(request)
        barrier.wait(timeout=10)
        return response

    async def run(calls: list[Callable[[], Any]]) -> list[Any]:
        results: list[Any] = [None] * len(calls)
        errors: list[BaseException] = []

        def work(index: int) -> None:
            try:
                results[index] = calls[index]()
            except BaseException as error:  # noqa: BLE001
                errors.append(error)

        threads = [threading.Thread(target=work, args=(index,)) for index in range(len(calls))]

        for thread in threads:
            thread.start()

        for thread in threads:
            thread.join()

        assert not errors, errors
        return results

    return handler, run


def overlap_tasks(server: Server, parties: int) -> tuple[Any, Any]:
    """The same for `asyncio`: the handler waits until `parties` requests are in it."""
    barrier = asyncio.Barrier(parties)

    async def handler(request: httpx.Request) -> httpx.Response:
        response = server(request)
        await barrier.wait()
        return response

    async def run(calls: list[Callable[[], Any]]) -> list[Any]:
        return await asyncio.wait_for(asyncio.gather(*(call() for call in calls)), 10)

    return handler, run


@dataclass
class Kit:
    """The classes of one flavor: blocking, or `asyncio`."""

    name: str
    http_class: Any
    closing_class: Any
    signed_class: Any
    client_class: Any
    overlap: Any

    def http(self, handler: Any, **options: Any) -> Any:
        return self.http_class(transport=httpx.MockTransport(handler), **options)


SYNC = Kit("sync", httpx.Client, ClosingClient, SignedClient, Client, overlap_threads)
ASYNC = Kit("async", httpx.AsyncClient, ClosingAsyncClient, SignedAsyncClient, AsyncClient, overlap_tasks)


async def done(value: Any) -> Any:
    """The result of a call of either flavor."""
    return await value if inspect.isawaitable(value) else value


async def raises(kind: type[BaseException], call: Callable[[], Any]) -> Any:
    try:
        result = await done(call())
    except kind as error:
        return error

    raise AssertionError(f"no {kind.__name__}: the call returned {result!r}")


def state(http: Any) -> Any:
    """Each setting of an `httpx` client that the SDK must not change."""
    return (
        str(http.base_url),
        http.headers.multi_items(),
        http.auth,
        str(http.params),
        http.timeout,
        {name: list(hooks) for name, hooks in http.event_hooks.items()},
        http.follow_redirects,
        http.is_closed,
    )


async def check_separate_clients(kit: Kit) -> None:
    """Two SDK clients on one `httpx` client each send only their own host and headers."""
    for first, second in (("a", "b"), ("b", "a")):
        server = Server()
        http = kit.http(
            server,
            base_url="https://caller.test/root",
            headers={"X-Caller": "kept"},
            params={"caller": "1"},
            timeout=5.0,
            follow_redirects=True,
        )
        before = state(http)

        clients: dict[str, Any] = {}

        for name in (first, second):
            clients[name] = kit.client_class(
                base_url=f"https://{name}.test", headers=A if name == "a" else B, http_client=http
            )

        # A third client has no headers of its own. It gets no login of the other two.
        clients["c"] = kit.client_class(base_url="https://c.test", http_client=http)

        want = {"a": ("a.test", "Bearer A", "key-a"), "b": ("b.test", "Bearer B", "key-b"), "c": ("c.test", None, None)}

        # One after the other, in both orders.
        for name in (first, second, "c", first, "c", second):
            pet = await done(clients[name].pets.get_api_pets_pet_id(7))
            assert pet.name == f"{name}.test", (kit.name, pet)
            assert server.logins()[-1] == want[name], (kit.name, name, server.logins()[-1])
            assert server.seen[-1].url.path == "/pets/7" and server.seen[-1].headers["x-caller"] == "kept"
            assert server.seen[-1].url.params["caller"] == "1"

        assert await done(clients["a"].pets.delete_api_pets_pet_id(7)) is None
        assert server.logins()[-1] == want["a"] and server.seen[-1].method == "DELETE"

        assert state(http) == before, (kit.name, state(http), before)


async def check_overlap(kit: Kit) -> None:
    """Requests of three SDK clients that are in the transport at the same time keep their own host and headers."""
    for names in (("a", "b", "c"), ("c", "b", "a")):
        server = Server()
        handler, run = kit.overlap(server, 3)
        http = kit.http(handler, base_url="https://caller.test/root")
        before = state(http)

        clients = {
            name: kit.client_class(base_url=f"https://{name}.test", headers=headers, http_client=http)
            for name, headers in (("a", A), ("b", B), ("c", None))
        }

        for _ in range(5):
            pets = await run([lambda name=name: clients[name].pets.get_api_pets_pet_id(7) for name in names])
            # Each caller gets the answer to its own request.
            assert [pet.name for pet in pets] == [f"{name}.test" for name in names], (kit.name, pets)

        assert len(server.seen) == 15

        for login in server.logins():
            assert login in (("a.test", "Bearer A", "key-a"), ("b.test", "Bearer B", "key-b"), ("c.test", None, None)), login

        assert state(http) == before


async def check_cookies(kit: Kit) -> None:
    """Cookies belong to the `httpx` client, with the rules of httpx for domains."""

    def respond(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/login":
            domain = "; Domain=shared.test" if request.url.host.endswith("shared.test") else ""
            return httpx.Response(204, headers={"Set-Cookie": f"session={request.url.host}; Path=/{domain}"})

        if "cookie" not in request.headers:
            return httpx.Response(401)

        return httpx.Response(200, json={"id": 7, "name": request.headers["cookie"]})

    server = Server(respond)
    http = kit.http(server)
    a = kit.client_class(base_url="https://a.test", http_client=http)
    again = kit.client_class(base_url="https://a.test", http_client=http)
    b = kit.client_class(base_url="https://b.test", http_client=http)

    # A login that sets a cookie, and then a request that needs it.
    assert await done(a.request("post", "/login", cast_to=None)) is None
    assert (await done(a.pets.get_api_pets_pet_id(7))).name == "session=a.test"

    # A second SDK client of the same host shares the cookie.
    assert (await done(again.pets.get_api_pets_pet_id(7))).name == "session=a.test"

    # A cookie that host A sets for itself does not go to host B.
    error = await raises(APIStatusError, lambda: b.pets.get_api_pets_pet_id(7))
    assert error.status_code == 401 and "cookie" not in server.seen[-1].headers

    # A cookie of a parent domain goes to each host of that domain.
    http = kit.http(server)
    one = kit.client_class(base_url="https://one.shared.test", http_client=http)
    two = kit.client_class(base_url="https://two.shared.test", http_client=http)
    await done(one.request("post", "/login", cast_to=None))
    assert (await done(two.pets.get_api_pets_pet_id(7))).name == "session=one.shared.test"


async def check_callers_code(kit: Kit) -> None:
    """A subclass, a hook and an `auth` of the caller work as they do in httpx."""
    # A client that closes itself when it is deleted stays open: the SDK has no copy of it to delete.
    server = Server()
    handler, run = kit.overlap(server, 2)
    http = kit.closing_class(transport=httpx.MockTransport(handler))
    a = kit.client_class(base_url="https://a.test", headers=A, http_client=http)
    b = kit.client_class(base_url="https://b.test", headers=B, http_client=http)

    for _ in range(3):
        await run([lambda: a.pets.get_api_pets_pet_id(7), lambda: b.pets.get_api_pets_pet_id(7)])
        gc.collect()

    assert not http.is_closed and len(server.seen) == 6

    # A subclass that overrides `stream` still adds its login.
    server = Server()
    signed = kit.client_class(
        base_url="https://a.test", headers=A, http_client=kit.signed_class(transport=httpx.MockTransport(server))
    )
    await done(signed.pets.get_api_pets_pet_id(7))
    assert server.seen[-1].headers["x-signature"] == "signed" and server.logins()[-1] == ("a.test", "Bearer A", "key-a")

    # An error of a hook goes to the caller as it is, also from a method with no documented body.
    boom = RuntimeError("the hook failed")

    def fail(_: Any) -> None:
        raise boom

    async def fail_async(_: Any) -> None:
        raise boom

    hook = fail if kit is SYNC else fail_async

    for event in ("request", "response"):
        hooked = kit.client_class(base_url="https://a.test", http_client=kit.http(Server(), event_hooks={event: [hook]}))
        assert await raises(RuntimeError, lambda: hooked.pets.get_api_pets_pet_id(7)) is boom
        assert await raises(RuntimeError, lambda: hooked.pets.delete_api_pets_pet_id(7)) is boom

    # An error of `auth` goes to the caller as it is.
    class FailingAuth(httpx.Auth):
        def auth_flow(self, request: httpx.Request) -> Any:
            raise boom
            yield request

    authed = kit.client_class(base_url="https://a.test", http_client=kit.http(Server(), auth=FailingAuth()))
    assert await raises(RuntimeError, lambda: authed.pets.get_api_pets_pet_id(7)) is boom
    assert await raises(RuntimeError, lambda: authed.pets.delete_api_pets_pet_id(7)) is boom

    # An `auth` that sends a request of its own, which fails: no result, and the error of httpx.
    class TokenAuth(httpx.Auth):
        def auth_flow(self, request: httpx.Request) -> Any:
            yield httpx.Request("POST", "https://token.test/token")
            yield request

    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route to the token host", request=request)

    server = Server(refuse)
    tokened = kit.client_class(base_url="https://a.test", http_client=kit.http(server, auth=TokenAuth()))
    assert isinstance(await raises(httpx.ConnectError, lambda: tokened.pets.get_api_pets_pet_id(7)), httpx.ConnectError)
    assert isinstance(await raises(httpx.ConnectError, lambda: tokened.pets.delete_api_pets_pet_id(7)), httpx.ConnectError)
    assert [request.url.host for request in server.seen] == ["token.test", "token.test"]

    # A hook that reads a body that cannot be decoded: the error is of httpx, not of the SDK.
    def read(response: httpx.Response) -> None:
        response.read()

    async def read_async(response: httpx.Response) -> None:
        await response.aread()

    server = Server(lambda _: httpx.Response(200, headers={"Content-Encoding": "gzip"}, stream=httpx.ByteStream(b"not gzip")))
    reading = kit.client_class(
        base_url="https://a.test",
        http_client=kit.http(server, event_hooks={"response": [read if kit is SYNC else read_async]}),
    )
    assert isinstance(await raises(httpx.DecodingError, lambda: reading.pets.get_api_pets_pet_id(7)), httpx.DecodingError)
    assert isinstance(await raises(httpx.DecodingError, lambda: reading.pets.delete_api_pets_pet_id(7)), httpx.DecodingError)


async def check_close(kit: Kit) -> None:
    """An SDK client closes only an `httpx` client that it made."""
    server = Server()
    http = kit.http(server)
    a = kit.client_class(base_url="https://a.test", headers=A, http_client=http)
    b = kit.client_class(base_url="https://b.test", headers=B, http_client=http)

    await done(b.close())
    assert not http.is_closed
    assert (await done(a.pets.get_api_pets_pet_id(7))).name == "a.test"

    # A `with` block, which ends with no error and then with one.
    for fail in (False, True):
        scoped = kit.client_class(base_url="https://b.test", headers=B, http_client=http)

        try:
            if kit is SYNC:
                with scoped as client:
                    assert client.pets.get_api_pets_pet_id(7).name == "b.test"
                    if fail:
                        raise KeyError("in the block")
            else:
                async with scoped as client:
                    assert (await client.pets.get_api_pets_pet_id(7)).name == "b.test"
                    if fail:
                        raise KeyError("in the block")
        except KeyError:
            assert fail

        assert not http.is_closed
        assert (await done(a.pets.get_api_pets_pet_id(7))).name == "a.test"
        assert server.logins()[-1] == ("a.test", "Bearer A", "key-a")

    # A client that the SDK client made is closed.
    own = kit.client_class(base_url="https://a.test")
    inner = own._http  # pyright: ignore[reportPrivateUsage]
    await done(own.close())
    assert inner.is_closed

    if kit is SYNC:
        with kit.client_class(base_url="https://a.test") as client:
            inner = client._http  # pyright: ignore[reportPrivateUsage]
    else:
        async with kit.client_class(base_url="https://a.test") as client:
            inner = client._http  # pyright: ignore[reportPrivateUsage]

    assert inner.is_closed


async def check_urls(kit: Kit) -> None:
    """The URL of a request is the base URL of the SDK client, with the path at its end."""
    server = Server()
    http = kit.http(server, base_url="https://caller.test/root")

    for base_url, want in (
        ("https://a.test", "https://a.test/pets/7"),
        ("https://a.test/", "https://a.test/pets/7"),
        ("http://a.test", "http://a.test/pets/7"),
        ("https://a.test/v1", "https://a.test/v1/pets/7"),
        ("https://a.test/v1/", "https://a.test/v1/pets/7"),
        ("https://a.test/v1/v2//", "https://a.test/v1/v2//pets/7"),
        ("https://a.test:8443/v1", "https://a.test:8443/v1/pets/7"),
        ("https://[::1]:8443/v1", "https://[::1]:8443/v1/pets/7"),
        ("https://a.test/a%20b/c%2Fd", "https://a.test/a%20b/c%2Fd/pets/7"),
    ):
        client = kit.client_class(base_url=base_url, http_client=http)
        await done(client.pets.get_api_pets_pet_id(7))
        assert str(server.seen[-1].url) == want, (kit.name, base_url, str(server.seen[-1].url))

    client = kit.client_class(base_url="https://a.test/v1", http_client=http)

    # A path that starts with `//` stays on the host of the base URL.
    await done(client.request("get", "//evil.test/x", cast_to=None))
    assert str(server.seen[-1].url) == "https://a.test/v1/evil.test/x", str(server.seen[-1].url)

    # A path parameter cannot leave its segment.
    for value, want in (
        ("a/b", b"/v1/pets/a%2Fb"),
        ("//evil.test", b"/v1/pets/%2F%2Fevil.test"),
        ("@evil.test", b"/v1/pets/%40evil.test"),
        ("x?y=1#z", b"/v1/pets/x%3Fy%3D1%23z"),
    ):
        await done(client.request("get", "/pets/{petId}", path_params={"petId": value}, cast_to=None))
        assert server.seen[-1].url.raw_path == want and server.seen[-1].url.host == "a.test", server.seen[-1].url

    # An `httpx.URL` is a `base_url` too.
    await done(kit.client_class(base_url=httpx.URL("https://a.test/v1"), http_client=http).pets.get_api_pets_pet_id(7))
    assert str(server.seen[-1].url) == "https://a.test/v1/pets/7"

    # `None` is what an environment variable that is not set gives. The error names `base_url`.
    for bad in (None, 7, b"https://a.test"):
        error = await raises(TypeError, lambda: kit.client_class(base_url=bad, http_client=http))
        assert "`base_url` must be a `str` or an `httpx.URL`" in str(error), error

    # A `base_url` that is not a whole `http` or `https` URL is refused, and its password is not in the error.
    sent = len(server.seen)

    for bad in (
        "",
        "a.test",
        "/v1",
        "//a.test",
        "//user:secret@a.test",
        "ftp://user:secret@a.test",
        "https://",
        "https://user:secret@",
        "https://user:secret@a.test:port",
        "https://user:secret@a.test?x=1",
        "https://user:secret@a.test?",
        "https://user:secret@a.test#part",
        "https://user:secret@a.test ",
        " https://user:secret@a.test",
        "https://user:secret@a.test\\@evil.test",
        "https://user:secret@a.test\tb",
    ):
        error = await raises(ValueError, lambda: kit.client_class(base_url=bad, http_client=http))
        assert "`base_url` must be" in str(error), (bad, error)

        # The error of httpx, which can show the URL, is not kept with this one.
        assert error.__cause__ is None and error.__context__ is None, (bad, error.__context__)
        assert "secret" not in str(error) and "user" not in str(error), (bad, error)

    assert len(server.seen) == sent


async def check_logins(kit: Kit) -> None:
    """Which login a request has: of the call, of the SDK client, of `base_url`, or of the `httpx` client."""
    server = Server()
    auth = httpx.BasicAuth("u", "p")
    with_auth = kit.http(server, auth=auth)
    no_auth = kit.http(server)

    async def sent(client: Any, headers: Any = None) -> str | None:
        await done(client.request("get", "/pets", headers=headers, cast_to=None))
        return server.seen[-1].headers.get("authorization")

    # `auth` of the caller's client applies when the SDK client and the call have no `Authorization` header.
    assert await sent(kit.client_class(base_url="https://a.test", http_client=with_auth)) == basic("u:p")

    # A header of the SDK client or of the call is sent as it is, in any case.
    for name in ("Authorization", "authorization", "AUTHORIZATION"):
        client = kit.client_class(base_url="https://a.test", headers={name: "Bearer SDK"}, http_client=with_auth)
        assert await sent(client) == "Bearer SDK"
        assert await sent(client, {name.swapcase(): "Bearer call"}) == "Bearer call"

        plain = kit.client_class(base_url="https://a.test", http_client=with_auth)
        assert await sent(plain, {name: "Bearer call"}) == "Bearer call"
        assert await sent(plain) == basic("u:p")

    assert with_auth.auth is auth

    # A user name and password in `base_url` are the login of that SDK client, with or without `auth`.
    for http in (no_auth, with_auth):
        client = kit.client_class(base_url="https://user:pass@a.test/v1", http_client=http)
        assert await sent(client) == basic("user:pass")
        assert server.seen[-1].url.host == "a.test" and server.seen[-1].url.path == "/v1/pets"

        # With an `Authorization` header in the call too, nothing is sent.
        count = len(server.seen)
        error = await raises(ValueError, lambda: client.request("get", "/pets", headers={"authorization": "x"}, cast_to=None))
        assert ":pass" not in str(error) and "user" in str(error) and len(server.seen) == count

        # With one in the SDK client too, the client is not made.
        error = await raises(
            ValueError,
            lambda: kit.client_class(base_url="https://user:pass@a.test", headers={"AUTHORIZATION": "x"}, http_client=http),
        )
        assert ":pass" not in str(error) and "user" in str(error)

    # A user name alone, and a password alone, are a login too.
    for login in ("user", ":pass"):
        client = kit.client_class(base_url=f"https://{login}@a.test", http_client=with_auth)
        assert await sent(client) == basic(login if ":" in login else login + ":")
        await raises(ValueError, lambda: client.request("get", "/pets", headers={"Authorization": "x"}, cast_to=None))

    # `https://:@a.test` has no login: `auth` of the caller's client applies, as in httpx.
    assert await sent(kit.client_class(base_url="https://:@a.test", http_client=with_auth)) == basic("u:p")
    assert await sent(kit.client_class(base_url="https://:@a.test", http_client=no_auth)) is None

    # An error of a status does not show the login of the URL.
    server.respond = lambda _: httpx.Response(500)
    error = await raises(APIStatusError, lambda: kit.client_class(base_url="https://user:pass@a.test", http_client=no_auth).pets.get_api_pets_pet_id(7))
    assert str(error) == "GET https://a.test/pets/7 returned 500", str(error)
    server.respond = None

    # The headers of the SDK client are read as httpx reads them: a value of a `str` subclass,
    # and a name that an `httpx.Headers` has two times.
    class Secret(str):
        pass

    assert await sent(kit.client_class(base_url="https://a.test", headers={"Authorization": Secret("Bearer s")}, http_client=no_auth)) == "Bearer s"

    twice = kit.client_class(
        base_url="https://a.test", headers=httpx.Headers([("Cookie", "a=1"), ("Cookie", "b=2")]), http_client=no_auth
    )
    await done(twice.pets.get_api_pets_pet_id(7))
    assert server.seen[-1].headers.get_list("cookie") == ["a=1", "b=2"], server.seen[-1].headers
    await done(twice.request("get", "/pets", headers={"cookie": "c=3"}, cast_to=None))
    assert server.seen[-1].headers.get_list("cookie") == ["c=3"]

    # The defaults of the caller's client apply, unless the SDK client or the call replaces them.
    defaults = kit.http(server, headers={"Authorization": "Bearer caller", "X-Api-Key": "caller-key", "X-Caller": "kept"})

    await done(kit.client_class(base_url="https://a.test", http_client=defaults).pets.get_api_pets_pet_id(7))
    assert server.logins()[-1] == ("a.test", "Bearer caller", "caller-key")

    replacing = kit.client_class(base_url="https://a.test", headers={"x-api-key": "key-a"}, http_client=defaults)
    await done(replacing.pets.get_api_pets_pet_id(7))
    assert server.logins()[-1] == ("a.test", "Bearer caller", "key-a") and server.seen[-1].headers["x-caller"] == "kept"
    assert server.seen[-1].headers.get_list("x-api-key") == ["key-a"]

    await done(replacing.request("get", "/pets", headers={"X-API-KEY": "key-call", "authorization": "Bearer call"}, cast_to=None))
    assert server.logins()[-1] == ("a.test", "Bearer call", "key-call")
    assert server.seen[-1].headers.get_list("x-api-key") == ["key-call"]

    # The login of `base_url` wins over an `Authorization` default of the caller's client.
    await done(kit.client_class(base_url="https://user:pass@a.test", http_client=defaults).pets.get_api_pets_pet_id(7))
    assert server.logins()[-1] == ("a.test", basic("user:pass"), "caller-key")

    assert defaults.headers["x-api-key"] == "caller-key" and defaults.headers["authorization"] == "Bearer caller"


async def check_redirects(kit: Kit) -> None:
    """A redirect is an error, and no second request is sent, whatever the caller's client says."""
    for status in (301, 302, 303, 307, 308):
        for location in ("https://a.test/moved", "/moved", "https://evil.test/moved"):
            for follow in (True, False):
                server = Server(lambda _: httpx.Response(status, headers={"Location": location}))
                http = kit.http(server, follow_redirects=follow)
                client = kit.client_class(base_url="https://a.test", headers=A, http_client=http)

                for call in (lambda: client.pets.get_api_pets_pet_id(7), lambda: client.pets.delete_api_pets_pet_id(7)):
                    error = await raises(APIStatusError, call)
                    assert error.status_code == status and error.response.headers["location"] == location

                assert server.logins() == [("a.test", "Bearer A", "key-a")] * 2, (kit.name, status, location, server.logins())
                assert http.follow_redirects is follow


async def check_bodies(kit: Kit) -> None:
    """A body that the SDK cannot read is an error with the response, when the document gives the status a body."""
    server = Server()
    client = kit.client_class(base_url="https://a.test", http_client=kit.http(server))

    for content, reason in ((b'{"id": 7, "name": "\xff"}', "is not JSON"), (b"not json", "is not JSON"), (b"", "is empty")):
        server.respond = lambda _: httpx.Response(200, content=content)
        error = await raises(APIResponseValidationError, lambda: client.pets.get_api_pets_pet_id(7))
        assert reason in str(error) and error.response.status_code == 200 and error.response.content == content
        assert (error.__cause__ is None) == (content == b""), (content, error.__cause__)

    # A body that httpx cannot decode: an error with its cause for a status with a body, and for a status that is not 2xx.
    def undecodable(status: int) -> Callable[[httpx.Request], httpx.Response]:
        return lambda _: httpx.Response(status, headers={"Content-Encoding": "gzip"}, stream=httpx.ByteStream(b"not gzip"))

    server.respond = undecodable(200)
    error = await raises(APIResponseValidationError, lambda: client.pets.get_api_pets_pet_id(7))
    assert "cannot be decoded" in str(error) and isinstance(error.__cause__, httpx.DecodingError)
    assert error.response.status_code == 200

    server.respond = undecodable(500)
    error = await raises(APIStatusError, lambda: client.pets.get_api_pets_pet_id(7))
    assert error.status_code == 500 and isinstance(error.__cause__, httpx.DecodingError)

    # The document gives this status no body, so a body that cannot be decoded is not an error.
    server.respond = undecodable(204)
    assert await done(client.pets.delete_api_pets_pet_id(7)) is None

    # Each status that is not 2xx is an error, also a 1xx.
    for status in (101, 199, 300, 304, 400, 404, 500, 599):
        server.respond = lambda _: httpx.Response(status, json={"id": 7, "name": "Rex"})

        for call in (lambda: client.pets.get_api_pets_pet_id(7), lambda: client.pets.delete_api_pets_pet_id(7)):
            error = await raises(APIStatusError, call)
            assert error.status_code == status and error.response.json()["name"] == "Rex"


async def main() -> None:
    for kit in (SYNC, ASYNC):
        await check_separate_clients(kit)
        await check_overlap(kit)
        await check_cookies(kit)
        await check_callers_code(kit)
        await check_close(kit)
        await check_urls(kit)
        await check_logins(kit)
        await check_redirects(kit)
        await check_bodies(kit)


asyncio.run(main())
print("ok")
