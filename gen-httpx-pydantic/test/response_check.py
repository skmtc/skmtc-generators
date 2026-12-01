"""Checks what a generated method returns, and what it raises, for each status and each body.

Each case runs with the blocking client and with the `asyncio` one. No request leaves the process.

Run it with the folder that holds the `strict` package on the path:
    python response_check.py <folder>
"""

from __future__ import annotations

import asyncio
import json
import sys
from typing import Any, AsyncIterator, Iterator

import httpx

sys.path.insert(0, sys.argv[1])

from strict._base_client import APIResponseValidationError, APIStatusError  # noqa: E402
from strict.client import AsyncClient, Client  # noqa: E402
from strict.resources.answers import AsyncAnswersResource, MixedInlineGetResponse200  # noqa: E402
from strict.types.item import Item  # noqa: E402

ITEM = b'{"id": 7}'
EMPTY = "The body is empty"
NOT_JSON = "The body is not JSON"
UNREADABLE = "The body cannot be decoded"
WRONG = "Input should be"

# The status and the body of an answer, and what the method gives: a value, or the start of an error's message.
Case = tuple[int, bytes, Any]

ITEM_CASES: list[Case] = [(200, ITEM, Item(id=7)), (201, ITEM, Item(id=7)), (200, b"null", WRONG)]
EMPTY_CASES: list[Case] = [(status, b"", EMPTY) for status in (200, 201, 202, 204, 205, 299)]
NONE_CASES: list[Case] = [(status, body, None) for status in (200, 201, 204, 299) for body in (b"", ITEM, b"\xff")]

CASES: dict[str, list[Case]] = {
    "get_api_body200": ITEM_CASES + EMPTY_CASES,
    "get_api_body201": ITEM_CASES + EMPTY_CASES,
    "get_api_body204": ITEM_CASES + EMPTY_CASES,
    "get_api_none200": NONE_CASES,
    "get_api_none201": NONE_CASES,
    "get_api_none204": NONE_CASES,
    # Only the 204 has no body. The document does not name a 202.
    "get_api_mixed": ITEM_CASES + [(200, b"", EMPTY), (204, b"", None), (202, b"", EMPTY), (205, b"", EMPTY)],
    # The status decides, and not the body.
    "get_api_mixed_late": [
        (200, b"", None),
        (200, ITEM, None),
        (201, ITEM, Item(id=7)),
        (201, b"", EMPTY),
        (204, b"", EMPTY),
    ],
    "get_api_mixed_inline": [(200, ITEM, MixedInlineGetResponse200(id=7)), (204, b"", None), (200, b"", EMPTY)],
    # `2XX` is each 2xx that the document does not name.
    "get_api_range_body": ITEM_CASES + EMPTY_CASES,
    "get_api_range_none": NONE_CASES,
    "get_api_range_rest": [
        (200, ITEM, Item(id=7)),
        (200, b"", EMPTY),
        (201, b"", None),
        (204, b"", None),
        (299, b"", None),
    ],
    "get_api_range_except": ITEM_CASES + [(204, b"", None), (200, b"", EMPTY), (205, b"", EMPTY)],
    # `default` is each success only when the document names no other one.
    "get_api_default_body": ITEM_CASES + EMPTY_CASES,
    "get_api_default_none": NONE_CASES,
    "get_api_default_beside": ITEM_CASES + EMPTY_CASES,
    "get_api_default_problem": NONE_CASES,
    # A `null` is a body: it is valid only when the type allows it. An empty body is not a `null`.
    "get_api_nullable": [
        (200, '"é"'.encode(), "é"),
        # UTF-8 with a byte order mark.
        (200, '"é"'.encode("utf-8-sig"), "é"),
        (200, b'"text"', "text"),
        (200, b"null", None),
        (200, b"", EMPTY),
        (204, b"", EMPTY),
    ],
    "get_api_nullable_mixed": [(200, b'"text"', "text"), (200, b"null", None), (200, b"", EMPTY), (204, b"", None)],
    "get_api_failures": NONE_CASES,
}

UNREADABLE_CASES: list[tuple[bytes, dict[str, str], str, type[Exception]]] = [
    (b'{"id": "\xff"}', {}, NOT_JSON, UnicodeDecodeError),
    (b"not json", {}, NOT_JSON, json.JSONDecodeError),
    (b" ", {}, NOT_JSON, json.JSONDecodeError),
    # Python's `json` reads each of these, and none is JSON in UTF-8.
    ('{"id": 7}'.encode("utf-16"), {}, NOT_JSON, UnicodeDecodeError),
    ('{"id": 7}'.encode("utf-16-le"), {}, NOT_JSON, ValueError),
    ('{"id": 7}'.encode("utf-32"), {}, NOT_JSON, UnicodeDecodeError),
    (b'{"id": 7, "x": "\xed\xa0\x80"}', {}, NOT_JSON, UnicodeDecodeError),
    (b'{"id": 7, "x": NaN}', {}, NOT_JSON, ValueError),
    (b'{"id": 7, "x": Infinity}', {}, NOT_JSON, ValueError),
    (b'{"id": 7, "x": -Infinity}', {}, NOT_JSON, ValueError),
    # Python does not read a number this long.
    (b'{"id": ' + b"1" * 5000 + b"}", {}, NOT_JSON, ValueError),
    (b"[" * 200_000, {}, NOT_JSON, RecursionError),
    (b"not gzip", {"Content-Encoding": "gzip"}, UNREADABLE, httpx.DecodingError),
]


class Body(httpx.SyncByteStream, httpx.AsyncByteStream):
    """The bytes of an answer as they arrive: `httpx` decodes them when the SDK reads them."""

    def __init__(self, content: bytes) -> None:
        self.content = content

    def __iter__(self) -> Iterator[bytes]:
        yield self.content

    async def __aiter__(self) -> AsyncIterator[bytes]:
        yield self.content


def to_outcome(
    runner: asyncio.Runner | None,
    method: str,
    status: int,
    content: bytes,
    headers: dict[str, str] | None = None,
) -> Any:
    """What a generated method returns or raises for an answer, with the blocking client when there is no runner."""
    seen: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(status, headers=headers, stream=Body(content))

    transport = httpx.MockTransport(answer)

    try:
        if runner is None:
            client = Client(base_url="https://a.test", http_client=httpx.Client(transport=transport))
            return getattr(client.answers, method)()

        async_client = AsyncClient(base_url="https://a.test", http_client=httpx.AsyncClient(transport=transport))
        return runner.run(getattr(async_client.answers, method)())
    except (APIStatusError, APIResponseValidationError) as error:
        assert error.response.status_code == error.status_code == status
        assert error.response.request is seen[0] and error.response.is_closed
        return error
    finally:
        # One request, with the exact host, path and headers.
        assert [(str(request.url), request.headers["host"]) for request in seen] == [(to_url(method), "a.test")], seen
        assert set(seen[0].headers) == {"host", "accept", "accept-encoding", "connection", "user-agent"}


def to_url(method: str) -> str:
    path = method.removeprefix("get_api_").replace("_", "/")

    for status in ("200", "201", "204"):
        path = path.replace(status, f"/{status}")

    return f"https://a.test/{path}"


def check(runner: asyncio.Runner | None) -> None:
    for method, cases in CASES.items():
        for status, content, wanted in cases:
            outcome = to_outcome(runner, method, status, content)

            if wanted in (EMPTY, WRONG):
                assert isinstance(outcome, APIResponseValidationError), (method, status, content, outcome)
                assert outcome.errors[0]["msg"].startswith(wanted), (method, status, content, outcome)
            else:
                assert type(outcome) is type(wanted) and outcome == wanted, (method, status, content, outcome)

        # Each other status is an error, with a body and with none, also when the body cannot be decoded.
        for status in (100, 101, 103, 199, 300, 301, 304, 307, 399, 400, 404, 499, 500, 599):
            for content, headers in ((b"", {}), (ITEM, {}), (b"not gzip", {"Content-Encoding": "gzip"})):
                outcome = to_outcome(runner, method, status, content, headers)
                assert isinstance(outcome, APIStatusError), (method, status, content, outcome)
                assert str(outcome) == f"GET {to_url(method)} returned {status}", outcome

                if not headers:
                    assert outcome.response.content == content

    for content, headers, message, cause in UNREADABLE_CASES:
        outcome = to_outcome(runner, "get_api_mixed", 200, content, headers)
        assert isinstance(outcome, APIResponseValidationError), (content[:20], outcome)
        assert outcome.errors[0]["msg"].startswith(message) and message in str(outcome), outcome
        assert isinstance(outcome.__cause__, cause), repr(outcome.__cause__)

        # A status with no body has nothing to decode, also when no status of the method has one.
        assert to_outcome(runner, "get_api_mixed", 204, content, headers) is None
        assert to_outcome(runner, "get_api_none200", 200, content, headers) is None

    # The traceback shows an error that the caller was handling.
    handled = LookupError("not in the cache")

    try:
        raise handled
    except LookupError:
        outcome = to_outcome(runner, "get_api_mixed", 500, b"")

    assert isinstance(outcome, APIStatusError) and not outcome.__suppress_context__, outcome

    # In the `asyncio` client, another context can be between the two.
    if runner is None:
        assert outcome.__context__ is handled, repr(outcome.__context__)


def read_id(client: Client) -> int:
    """pyright reads this: a result that can be `None` needs a check. `unchecked_none.py` has none."""
    item = client.answers.get_api_mixed()
    inline = client.answers.get_api_mixed_inline()

    # No check is needed for a method that always returns a value.
    return client.answers.get_api_body200().id + (item.id if item else 0) + (inline.id if inline else 0)


async def read_id_async(answers: AsyncAnswersResource) -> int:
    item = await answers.get_api_mixed()

    return (await answers.get_api_body200()).id + (item.id if item else 0)


# Each method of the document has its cases.
assert set(CASES) == {name for name in vars(type(Client(base_url="https://a.test").answers)) if name[0] != "_"}

check(None)

with asyncio.Runner() as runner:
    check(runner)

print("ok")
