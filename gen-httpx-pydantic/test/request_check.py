"""Checks the host, the path, the headers and the login of each request, with many SDK clients on one `httpx` client.

Each case runs with the blocking client and with the `asyncio` one. No request leaves the process.

Run it with the folder that holds the `strict` package on the path:
    python request_check.py <folder>
"""

from __future__ import annotations

import asyncio
import sys
import threading
import traceback
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

import httpx
from pydantic import HttpUrl

sys.path.insert(0, sys.argv[1])

from strict._base_client import APIStatusError  # noqa: E402
from strict.client import AsyncClient, Client  # noqa: E402
from strict.types.item import Item  # noqa: E402

ITEM = {"id": 7}

# What `httpx` sends with each request. Each other header is compared.
HTTPX_HEADERS = {"accept", "accept-encoding", "connection", "user-agent"}

Handler = Callable[[httpx.Request], httpx.Response]
Sent = tuple[str, str, str, list[tuple[str, str]]]


class Blocking:
    """The blocking client, and how to use it."""

    client = Client

    def http(self, handler: Handler, *, together: int = 1, **settings: Any) -> Any:
        """A client with a fake transport. It answers when `together` requests are in it at the same time."""
        barrier = threading.Barrier(together, timeout=10)

        def answer(request: httpx.Request) -> httpx.Response:
            response = handler(request)
            barrier.wait()
            return response

        return httpx.Client(transport=httpx.MockTransport(answer), **settings)

    def run(self, call: Callable[[], Any]) -> Any:
        return call()

    def run_together(self, calls: list[Callable[[], Any]]) -> list[Any]:
        with ThreadPoolExecutor(len(calls)) as pool:
            return [future.result() for future in [pool.submit(call) for call in calls]]

    def use_block(self, client: Any, call: Callable[[], Any]) -> Any:
        with client as entered:
            assert entered is client
            return call()


class Asyncio:
    """The `asyncio` client, and how to use it."""

    client = AsyncClient

    def __init__(self, runner: asyncio.Runner) -> None:
        self.runner = runner

    def http(self, handler: Handler, *, together: int = 1, **settings: Any) -> Any:
        barrier = asyncio.Barrier(together)

        async def answer(request: httpx.Request) -> httpx.Response:
            response = handler(request)
            async with asyncio.timeout(10):
                await barrier.wait()
            return response

        return httpx.AsyncClient(transport=httpx.MockTransport(answer), **settings)

    def run(self, call: Callable[[], Any]) -> Any:
        async def run() -> Any:
            return await call()

        return self.runner.run(run())

    def run_together(self, calls: list[Callable[[], Any]]) -> list[Any]:
        async def run() -> list[Any]:
            return await asyncio.gather(*(call() for call in calls))

        return self.runner.run(run())

    def use_block(self, client: Any, call: Callable[[], Any]) -> Any:
        async def run() -> Any:
            async with client as entered:
                assert entered is client
                return await call()

        return self.runner.run(run())


Flavor = Blocking | Asyncio


def to_sent(request: httpx.Request) -> Sent:
    headers = [(name, value) for name, value in request.headers.multi_items() if name not in HTTPX_HEADERS]
    origin = f"{request.url.scheme}://{request.url.netloc.decode()}"

    return request.method, origin, request.url.raw_path.decode(), sorted(headers)


def sent(method: str, origin: str, path: str, **headers: str) -> Sent:
    """What `to_sent` gives for a request. A header name is written with `_` for `-`."""
    host = ("host", origin.split("://")[1])

    return method, origin, path, sorted([host, *((name.replace("_", "-"), value) for name, value in headers.items())])


def basic(login: str) -> str:
    return f"Basic {b64encode(login.encode()).decode()}"


def to_state(http: Any) -> object:
    """Each setting of an `httpx` client that a request must not change."""
    return (
        str(http.base_url),
        list(http.headers.raw),
        http.auth,
        str(http.params),
        sorted((cookie.domain, cookie.path, cookie.name, cookie.value) for cookie in http.cookies.jar),
        http.timeout,
        http.follow_redirects,
        http.is_closed,
    )


class Server:
    """A fake server: it records each request."""

    def __init__(self) -> None:
        self.seen: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)
        return httpx.Response(204) if request.method == "DELETE" else httpx.Response(200, json=ITEM)

    def last(self) -> Sent:
        return to_sent(self.seen[-1])


def expect_value_error(build: Callable[[], Any], *secrets: str) -> ValueError:
    """Checks that `build` raises `ValueError`, with no secret in it or in an error behind it."""
    try:
        build()
    except ValueError as error:
        assert error.__cause__ is None and error.__context__ is None, repr(error.__context__)
        assert not any(secret in f"{error!r} {error}" for secret in secrets), repr(error)
        return error

    raise AssertionError("no ValueError")


def check_shared(flavor: Flavor) -> None:
    """Two SDK clients with a login, and one with none, on one `httpx` client with settings of its own."""
    for order in ("ab", "ba"):
        for together in (False, True):
            logins = {
                "a": ("https://a.shared.test/v1", {"Authorization": "Bearer A", "X-Api-Key": "key-a"}),
                "b": ("http://b.shared.test:8443", {"authorization": "Bearer B", "x-api-key": "key-b"}),
            }
            expected = {
                "a": ("https://a.shared.test", "/v1", {"authorization": "Bearer A", "x_api_key": "key-a"}),
                "b": ("http://b.shared.test:8443", "", {"authorization": "Bearer B", "x_api_key": "key-b"}),
            }
            in_flight: list[object] = []
            server = Server()

            def answer(request: httpx.Request) -> httpx.Response:
                in_flight.append(to_state(http))
                response = server(request)
                # A cookie of the parent domain of both hosts, which `httpx` would send to both.
                response.headers["Set-Cookie"] = f"session={request.url.host}; Domain=shared.test; Path=/"
                return response

            http = flavor.http(
                answer,
                together=2 if together else 1,
                base_url="https://caller.test/caller",
                headers={"X-Team": "team", "X-Api-Key": "key-caller"},
                auth=("caller", "pw"),
                params={"trace": "1"},
                cookies={"caller": "c"},
                timeout=5,
                follow_redirects=True,
            )
            before = to_state(http)
            clients = {
                name: flavor.client(base_url=logins[name][0], headers=logins[name][1], http_client=http)
                for name in order
            }
            assert to_state(http) == before, "the constructor changed the client of the caller"

            def to_get(name: str) -> Callable[[], Any]:
                return lambda: clients[name].items.get_api_items_name(name)

            def to_delete(name: str) -> Callable[[], Any]:
                return lambda: clients[name].items.delete_api_items_name(name)

            # Twice, so that a cookie of the first round would go out in the second one.
            for _ in range(2):
                for make_call, method, result in ((to_get, "GET", Item(id=7)), (to_delete, "DELETE", None)):
                    server.seen.clear()
                    calls = [make_call(name) for name in order]
                    results = flavor.run_together(calls) if together else [flavor.run(call) for call in calls]
                    assert results == [result, result], results

                    wanted = []
                    for name in order:
                        origin, prefix, headers = expected[name]
                        path = f"{prefix}/items/{name}?trace=1"
                        wanted.append(sent(method, origin, path, cookie="caller=c", x_team="team", **headers))

                    got = [to_sent(request) for request in server.seen]
                    assert sorted(got) == sorted(wanted) if together else got == wanted, (got, wanted)

            assert in_flight == [before] * 8, "a request changed the client of the caller"
            assert to_state(http) == before

            # The third one has no login. It gets what the `httpx` client has, and nothing of A or B.
            third = flavor.client(base_url="https://c.shared.test", http_client=http)
            calls = [lambda: third.items.get_api_items_name("c")] * (2 if together else 1)
            assert flavor.run_together(calls) == [Item(id=7)] * len(calls)
            assert server.last() == sent(
                "GET",
                "https://c.shared.test",
                "/items/c?trace=1",
                authorization=basic("caller:pw"),
                cookie="caller=c",
                x_api_key="key-caller",
                x_team="team",
            ), server.last()

            # On an `httpx` client with no login, it sends none.
            http = flavor.http(server)
            for name in order:
                client = flavor.client(base_url=logins[name][0], headers=logins[name][1], http_client=http)
                flavor.run(lambda: client.items.get_api_items_name(name))
            third = flavor.client(base_url="https://c.shared.test", http_client=http)
            flavor.run(lambda: third.items.get_api_items_name("c"))
            assert server.last() == sent("GET", "https://c.shared.test", "/items/c"), server.last()


def check_same_host(flavor: Flavor) -> None:
    """Two logins on one host: the session cookie of A does not go out with the login of B."""
    server = Server()

    def answer(request: httpx.Request) -> httpx.Response:
        response = server(request)
        response.headers["Set-Cookie"] = "session=secret"
        return response

    http = flavor.http(answer)

    for login in ("Bearer A", "Bearer B"):
        client = flavor.client(base_url="https://api.test", headers={"Authorization": login}, http_client=http)
        flavor.run(lambda: client.items.get_api_items_name("x"))
        assert server.last() == sent("GET", "https://api.test", "/items/x", authorization=login), server.last()


def check_close(flavor: Flavor) -> None:
    """Closing one SDK client leaves the other one and the client of the caller as they are."""
    server = Server()
    http = flavor.http(server)

    def new(name: str) -> Any:
        headers = {"Authorization": f"Bearer {name}"}
        return flavor.client(base_url=f"https://{name}.test", headers=headers, http_client=http)

    def check_other() -> None:
        assert not http.is_closed
        assert flavor.run(lambda: other.items.get_api_items_name("x")) == Item(id=7)
        assert server.last() == sent("GET", "https://other.test", "/items/x", authorization="Bearer other")

    other = new("other")

    closed = new("closed")
    flavor.run(closed.close)
    check_other()

    block = new("block")
    assert flavor.use_block(block, lambda: block.items.get_api_items_name("x")) == Item(id=7)
    check_other()

    def fail() -> Any:
        raise LookupError("in the block")

    try:
        flavor.use_block(new("failed"), fail)
    except LookupError:
        pass
    else:
        raise AssertionError("the block hid the error")
    check_other()

    # A client that the SDK client made is closed, also after an exception.
    own = flavor.client(base_url="https://own.test")
    assert not own._http.is_closed
    flavor.run(own.close)
    assert own._http.is_closed

    own = flavor.client(base_url="https://own.test")
    try:
        flavor.use_block(own, fail)
    except LookupError:
        pass
    assert own._http.is_closed

    # A client that the caller closed stays closed.
    flavor.run(http.aclose if isinstance(http, httpx.AsyncClient) else http.close)
    try:
        flavor.run(lambda: other.items.get_api_items_name("x"))
    except RuntimeError as error:
        assert "closed" in str(error), error
    else:
        raise AssertionError("a request went out on a closed client")


def check_url(flavor: Flavor) -> None:
    server = Server()
    # The base URL of the caller's client must not have an effect.
    http = flavor.http(server, base_url="https://caller.test/caller")

    for base_url, origin, prefix in (
        ("https://a.test", "https://a.test", ""),
        ("https://a.test/", "https://a.test", ""),
        ("https://a.test/v1", "https://a.test", "/v1"),
        ("https://a.test/v1/", "https://a.test", "/v1"),
        ("HTTP://A.test:8080", "http://a.test:8080", ""),
        ("https://a.test:443/v1", "https://a.test", "/v1"),
        ("https://[::1]:8443/v1", "https://[::1]:8443", "/v1"),
        ("http://[2001:db8::1]", "http://[2001:db8::1]", ""),
        ("https://a.test/a%2Fb/c%20d", "https://a.test", "/a%2Fb/c%20d"),
        ("https://a.test/é", "https://a.test", "/%C3%A9"),
        # Not a place for a path parameter.
        ("https://a.test/{name}", "https://a.test", "/%7Bname%7D"),
    ):
        client = flavor.client(base_url=base_url, http_client=http)

        for name, escaped in (
            ("x", "x"),
            ("a/b", "a%2Fb"),
            ("//evil.test", "%2F%2Fevil.test"),
            ("@evil.test", "%40evil.test"),
            ("?a=b#c", "%3Fa%3Db%23c"),
            ("\\evil.test", "%5Cevil.test"),
            ("%2F", "%252F"),
            ("é", "%C3%A9"),
        ):
            assert flavor.run(lambda: client.items.get_api_items_name(name)) == Item(id=7)
            assert server.last() == sent("GET", origin, f"{prefix}/items/{escaped}"), (base_url, server.last())

        assert flavor.run(lambda: client.items.delete_api_items_name("x")) is None
        assert server.last() == sent("DELETE", origin, f"{prefix}/items/x"), server.last()

        # The path of the document has `//`. It is a path, and not a host.
        assert flavor.run(lambda: client.items.get_api_evil_test_x()) == Item(id=7)
        assert server.last() == sent("GET", origin, f"{prefix}//evil.test/x"), (base_url, server.last())

        # A path with no `/` at its start, from a call by hand.
        for path, wanted in (
            ("items", "/items"),
            ("@evil.test/x", "/@evil.test/x"),
            (".evil.test/x", "/.evil.test/x"),
            (":80@evil.test/x", "/:80@evil.test/x"),
            ("https://evil.test/x", "/https://evil.test/x"),
        ):
            assert flavor.run(lambda: client.request("get", path, cast_to=Item)) == Item(id=7)
            assert server.last() == sent("GET", origin, f"{prefix}{wanted}"), (base_url, server.last())


def check_refused_base_url(flavor: Flavor) -> None:
    server = Server()
    # A relative base URL would go to the host of this client.
    http = flavor.http(server, base_url="https://caller.test")

    base_urls: list[Any] = [
        "",
        "/v1",
        "//a.test/v1",
        "a.test",
        "a.test:443",
        "https:",
        "https://",
        "https:///v1",
        "https:a.test",
        "ftp://user:s3cret@a.test",
        "ws://user:s3cret@a.test",
        "file:///v1",
        "https://user:s3cret@",
        "https://user:s3cret@/v1",
        "https://user:s3cret@a.test?",
        "https://user:s3cret@a.test/v1?a=b",
        "https://user:s3cret@a.test#",
        "https://user:s3cret@a.test/v1#part",
        # An escape is missing, so `httpx` reads the password as the port, and its error shows it.
        "https://user:s3cret#x@a.test",
        "https://user:s3cret/x@a.test",
        "https://user:s3cret@a.test:port",
        "https://user:s3cret@[a.test]",
        "https://user:s3cret@a.test\n",
        " https://user:s3cret@a.test",
        # Not text. The `TypeError` of `httpx` shows the value.
        HttpUrl("https://user:s3cret@a.test"),
        b"https://user:s3cret@a.test",
    ]

    for base_url in base_urls:
        error = expect_value_error(lambda: flavor.client(base_url=base_url, http_client=http), "s3cret", "user")
        assert "`base_url` must be" in str(error), (base_url, error)

    assert server.seen == []


def check_refused_header(flavor: Flavor) -> None:
    """A value that `httpx` cannot send is an error that names the header only, and nothing is sent."""
    server = Server()
    http = flavor.http(server)

    for value in (
        "t0ken\n",
        "t0ken\r\nX-Other: t0ken",
        "t0ken\r",
        " t0ken",
        "t0ken ",
        "t0ken\t",
        "t0ken\0",
        "t0k\ven",
        "t0k\fen",
        "t0kenü",
    ):
        headers = {"X-Test": value}
        client = flavor.client(base_url="https://a.test", http_client=http)

        for build in (
            lambda: flavor.client(base_url="https://a.test", headers=headers, http_client=http),
            lambda: flavor.run(lambda: client.request("get", "/x", headers=headers, cast_to=Item)),
        ):
            error = expect_value_error(build, "t0k")
            assert "'X-Test'" in str(error), error

    # `httpx.Headers` can have a name two times. Its `items()` joins the values, so the space is not at an end.
    for repeated in ([("X-Test", "t0ken "), ("X-Test", "b")], [("X-Test", "b"), ("X-Test", " t0ken")]):
        both = httpx.Headers(repeated)
        error = expect_value_error(
            lambda: flavor.client(base_url="https://a.test", headers=both, http_client=http), "t0k"
        )
        assert "x-test" in str(error), error

    # A value that is not text.
    raw: Any = {"X-Test": b"t0ken\n"}
    expect_value_error(lambda: flavor.client(base_url="https://a.test", headers=raw, http_client=http), "t0ken")
    assert server.seen == []

    for value in ("", "a b\tc", "\x01", "a\x1c", "~!"):
        client = flavor.client(base_url="https://a.test", headers={"X-Test": value}, http_client=http)
        flavor.run(lambda: client.items.get_api_items_name("x"))
        assert server.last() == sent("GET", "https://a.test", "/items/x", x_test=value), server.last()


def check_login(flavor: Flavor) -> None:
    server = Server()

    def check(
        wanted: dict[str, str],
        *,
        base_url: str = "https://a.test",
        client_headers: dict[str, str] | None = None,
        call_headers: dict[str, str | None] | None = None,
        **settings: Any,
    ) -> None:
        http = flavor.http(server, **settings)
        client = flavor.client(base_url=base_url, headers=client_headers, http_client=http)
        before = to_state(http)

        for method, cast_to, result in (("GET", Item, Item(id=7)), ("DELETE", None, None)):
            server.seen.clear()
            call = lambda: client.request(method, "/x", headers=call_headers, cast_to=cast_to)  # noqa: E731
            assert flavor.run(call) == result
            # One request: no `auth` of the caller's client sent one of its own.
            assert [to_sent(request) for request in server.seen] == [sent(method, "https://a.test", "/x", **wanted)], (
                wanted,
                [to_sent(request) for request in server.seen],
            )

        # A generated method, which has no `Authorization` of its own.
        if call_headers is None:
            assert flavor.run(lambda: client.items.get_api_items_name("x")) == Item(id=7)
            assert server.last() == sent("GET", "https://a.test", "/items/x", **wanted), server.last()

        assert to_state(http) == before

    def set_login(request: httpx.Request) -> httpx.Request:
        request.headers["Authorization"] = "Bearer caller"
        return request

    # `auth` on the caller's client, in each form that `httpx` takes.
    for auth, login in (
        (("caller", "pw"), basic("caller:pw")),
        (httpx.BasicAuth("caller", "pw"), basic("caller:pw")),
        (set_login, "Bearer caller"),
    ):
        check({"authorization": login}, auth=auth)
        check({"authorization": login}, auth=auth, call_headers={"Authorization": None})
        check({"authorization": login, "x_api_key": "sdk"}, auth=auth, client_headers={"X-Api-Key": "sdk"})

        for name in ("Authorization", "authorization", "AUTHORIZATION"):
            check({"authorization": "Bearer SDK"}, auth=auth, client_headers={name: "Bearer SDK"})
            check({"authorization": "Bearer call"}, auth=auth, call_headers={name: "Bearer call"})
            check(
                {"authorization": "Bearer call"},
                auth=auth,
                client_headers={"AuthoriZation": "Bearer SDK"},
                call_headers={name: "Bearer call"},
            )
            # With `None`, the call does not replace the header of the SDK client.
            check(
                {"authorization": "Bearer SDK"},
                auth=auth,
                client_headers={"Authorization": "Bearer SDK"},
                call_headers={name: None},
            )

        # The login of the SDK client's URL wins over the login of the caller's client.
        check({"authorization": basic("url:pw")}, auth=auth, base_url="https://url:pw@a.test")

    # A login turns off all of the caller's `auth`, also a header that is not a login.
    def sign(request: httpx.Request) -> httpx.Request:
        request.headers["X-Signature"] = "made-up"
        return request

    check({"x_signature": "made-up"}, auth=sign)
    check({"authorization": "Bearer SDK"}, auth=sign, client_headers={"Authorization": "Bearer SDK"})
    check({"authorization": basic("url:pw")}, auth=sign, base_url="https://url:pw@a.test")

    # The defaults of the caller's client, and what replaces them.
    defaults = {"Authorization": "Bearer caller", "X-Api-Key": "caller", "X-Team": "team"}
    check({"authorization": "Bearer caller", "x_api_key": "caller", "x_team": "team"}, headers=defaults)
    check(
        {"authorization": "Bearer SDK", "x_api_key": "call", "x_team": "team"},
        headers=defaults,
        client_headers={"authorization": "Bearer SDK", "x-api-key": "sdk"},
        call_headers={"X-API-KEY": "call"},
    )
    check(
        {"authorization": basic("url:pw"), "x_api_key": "caller", "x_team": "team"},
        headers=defaults,
        base_url="https://url:pw@a.test",
    )

    # A user name and a password in the URL, with escapes, and one without the other.
    check({"authorization": basic("a@b:p w:/")}, base_url="https://a%40b:p%20w%3A%2F@a.test")
    check({"authorization": basic("user:")}, base_url="https://user@a.test")
    check({"authorization": basic(":pw")}, base_url="https://:pw@a.test")
    check({}, base_url="https://:@a.test")
    check({"authorization": "Bearer SDK"}, base_url="https://@a.test", client_headers={"Authorization": "Bearer SDK"})

    # A header of a generated method wins over both clients.
    http = flavor.http(server, headers={"x-api-key": "caller"})
    client = flavor.client(base_url="https://a.test", headers={"X-API-KEY": "sdk"}, http_client=http)
    flavor.run(lambda: client.items.get_api_items_name("x", x_api_key="call"))
    assert server.last() == sent("GET", "https://a.test", "/items/x", x_api_key="call"), server.last()
    flavor.run(lambda: client.items.get_api_items_name("x"))
    assert server.last() == sent("GET", "https://a.test", "/items/x", x_api_key="sdk"), server.last()

    # The SDK client has its own copy of the headers.
    headers = {"Authorization": "Bearer first"}
    client = flavor.client(base_url="https://a.test", headers=headers, http_client=flavor.http(server))
    headers["Authorization"] = "Bearer second"
    for call_headers, login in (({"Authorization": "Bearer call"}, "Bearer call"), (None, "Bearer first")):
        flavor.run(lambda: client.request("get", "/x", headers=call_headers, cast_to=Item))
        assert server.last() == sent("GET", "https://a.test", "/x", authorization=login), server.last()

    # Two logins are an error, before a request goes out.
    server.seen.clear()
    http = flavor.http(server)
    url = "https://user:s3cret@a.test"

    for name in ("Authorization", "authorization", "AUTHORIZATION"):
        second = {name: "Bearer t0ken"}
        expect_value_error(
            lambda: flavor.client(base_url=url, headers=second, http_client=http), "s3cret", "t0ken", "user:"
        )

        client = flavor.client(base_url=url, http_client=http)
        expect_value_error(
            lambda: flavor.run(lambda: client.request("get", "/x", headers=second, cast_to=Item)),
            "s3cret",
            "t0ken",
            "user:",
        )

    assert server.seen == []


def check_redirects(flavor: Flavor) -> None:
    for status in (301, 302, 303, 307, 308):
        for location in ("https://a.test/new", "/new", "https://other.test/new", "http://a.test/new"):
            for follow in (True, False):
                seen: list[httpx.Request] = []

                def answer(request: httpx.Request) -> httpx.Response:
                    seen.append(request)
                    return httpx.Response(status, headers={"Location": location})

                http = flavor.http(answer, follow_redirects=follow, params={"key": "s3cret"})
                client = flavor.client(
                    base_url="https://user:pw-s3cret@a.test", headers={"X-Api-Key": "key-s3cret"}, http_client=http
                )

                for method, call in (
                    ("GET", lambda: client.items.get_api_items_name("x")),
                    ("DELETE", lambda: client.items.delete_api_items_name("x")),
                ):
                    seen.clear()

                    try:
                        flavor.run(call)
                    except APIStatusError as error:
                        assert error.status_code == error.response.status_code == status
                        assert error.response.headers["Location"] == location
                        assert str(error) == f"{method} https://a.test/items/x returned {status}", error
                        # The text of the error and of each error behind it has no login.
                        assert "s3cret" not in "".join(traceback.format_exception_only(error)) + repr(error)
                        assert error.__cause__ is None and "s3cret" not in repr(error.__context__)
                        assert "pw-s3cret" not in str(error.response.request.url)
                    else:
                        raise AssertionError(f"a {status} is a success")

                    assert [to_sent(request) for request in seen] == [
                        sent(
                            method,
                            "https://a.test",
                            "/items/x?key=s3cret",
                            authorization=basic("user:pw-s3cret"),
                            x_api_key="key-s3cret",
                        )
                    ], seen


with asyncio.Runner() as runner:
    for flavor in (Blocking(), Asyncio(runner)):
        check_shared(flavor)
        check_same_host(flavor)
        check_close(flavor)
        check_url(flavor)
        check_refused_base_url(flavor)
        check_refused_header(flavor)
        check_login(flavor)
        check_redirects(flavor)

print("ok")
