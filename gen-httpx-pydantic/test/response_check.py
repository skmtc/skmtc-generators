"""Checks what each method of the responses SDK returns for each success status, with a fake transport.

A method returns `None` only for a status that the document gives no body.
Each check runs with the blocking client and with the `asyncio` client.

Run it with the folder that holds the `responses` package on the path:
    python response_check.py <folder>
"""

# The `ignore` in `unchecked` below must be needed: pyright fails this file when it is not.
# pyright: reportUnnecessaryTypeIgnoreComment=error

from __future__ import annotations

import asyncio
import inspect
import sys
from typing import Any, Callable

import httpx

sys.path.insert(0, sys.argv[1])

from responses._base_client import APIResponseValidationError, APIStatusError  # noqa: E402
from responses.client import AsyncClient, Client  # noqa: E402
from responses.types.pet import Pet  # noqa: E402

PET = b'{"name": "Rex"}'
REX = Pet(name="Rex")

# What a method must do with an answer.
EMPTY = "an error that says that the body is empty"
INVALID = "an error that names the place in the body"


def unchecked(client: Client) -> str:
    """pyright refuses this use of a result that can be `None`. The `ignore` is an error when pyright accepts the line."""
    return client.things.get_api_both().name  # pyright: ignore[reportOptionalMemberAccess]


def checked(client: Client) -> str | None:
    pet = client.things.get_api_both()

    return None if pet is None else pet.name


# For each method: the status and the body of an answer, and the result.
CASES: dict[str, list[tuple[int, bytes, Any]]] = {
    # A 200 with a body and a 204 with none.
    "get_api_both": [
        (200, PET, REX),
        (204, b"", None),
        # The document gives a 204 no body, so a body that it has is not used.
        (204, PET, None),
        (200, b"", EMPTY),
        # A JSON `null` is a body, and it is not a pet.
        (200, b"null", INVALID),
        # A status that the document does not name is read as one with a body.
        (201, PET, REX),
        (201, b"", EMPTY),
    ],
    # A 201 with a body.
    "create_api_created": [(201, PET, REX), (200, PET, REX), (201, b"", EMPTY), (200, b"", EMPTY), (204, b"", EMPTY)],
    # A 204 with no body: each success is `None`.
    "delete_api_gone": [(204, b"", None), (200, b"", None), (200, PET, None), (201, b"not json", None)],
    # `2XX` with a body.
    "get_api_range": [(200, PET, REX), (201, PET, REX), (299, PET, REX), (200, b"", EMPTY), (204, b"", EMPTY)],
    # A 200 with a body, and `2XX` with none: the exact status wins.
    "get_api_range_empty": [(200, PET, REX), (200, b"", EMPTY), (201, b"", None), (204, b"", None), (201, PET, None)],
    # A 204 with no body, and `2XX` with one.
    "get_api_empty_range": [(204, b"", None), (200, PET, REX), (201, PET, REX), (200, b"", EMPTY)],
    # A 200 with no body, and a 201 with one.
    "get_api_first_empty": [(200, b"", None), (201, PET, REX), (201, b"", EMPTY), (202, PET, REX), (202, b"", EMPTY)],
    # A 201 with no body, and a 204 with one: the document decides, not the status.
    "get_api_swapped": [(204, PET, REX), (201, b"", None), (201, PET, None), (204, b"", EMPTY), (200, PET, REX)],
    # `default` with a body, and no 2xx status: `default` is the success response.
    "get_api_default": [(200, PET, REX), (201, PET, REX), (200, b"", EMPTY), (204, b"", EMPTY)],
    # A 200 with a body, and `default` with none: `default` is the response of an error.
    "get_api_default_other": [(200, PET, REX), (200, b"", EMPTY), (204, b"", EMPTY), (201, PET, REX)],
    # A string that can be `null`: a JSON `null` is valid, and an empty body is not.
    "get_api_note": [(200, b'"hi"', "hi"), (200, b"null", None), (200, b"", EMPTY), (200, b"7", INVALID)],
}


async def done(value: Any) -> Any:
    """The result of a call of either flavor."""
    return await value if inspect.isawaitable(value) else value


async def check(client: Any, respond: dict[str, Any]) -> None:
    for method, cases in CASES.items():
        call: Callable[[], Any] = getattr(client.things, method)

        for status, body, want in cases:
            respond["status"], respond["body"] = status, body
            place = (type(client).__name__, method, status, body)

            if want in (EMPTY, INVALID):
                try:
                    result = await done(call())
                except APIResponseValidationError as error:
                    assert ("The body is empty" in str(error)) == (want is EMPTY), (place, error)
                    assert error.response.status_code == status and error.response.content == body, place
                else:
                    raise AssertionError((place, "returned", result))
            else:
                assert await done(call()) == want, place

        # A status that is not 2xx is an error for each method, with a body and with none.
        for status, body in ((301, b""), (404, PET), (500, b"")):
            respond["status"], respond["body"] = status, body

            try:
                result = await done(call())
            except APIStatusError as error:
                assert error.status_code == status and error.response.content == body
            else:
                raise AssertionError((method, status, "returned", result))


async def main() -> None:
    respond: dict[str, Any] = {}

    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(respond["status"], content=respond["body"])

    transport = httpx.MockTransport(handler)

    await check(Client(base_url="https://a.test", http_client=httpx.Client(transport=transport)), respond)
    await check(AsyncClient(base_url="https://a.test", http_client=httpx.AsyncClient(transport=transport)), respond)

    sync = Client(base_url="https://a.test", http_client=httpx.Client(transport=transport))
    respond["status"], respond["body"] = 200, PET
    assert checked(sync) == "Rex" and unchecked(sync) == "Rex"
    respond["status"], respond["body"] = 204, b""
    assert checked(sync) is None


asyncio.run(main())
print("ok")
