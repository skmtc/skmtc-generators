"""Sends and reads boolean and integer enums with the enums SDK, with a fake transport.

It checks the exact path, query, header and body of the request, and what the
client does with a response whose value is outside an enum.

Run it with the folder that holds the `enums` package on the path:
    python enum_sdk_check.py <folder>
"""

# The `ignore` below must be needed: pyright fails this file when it is not.
# pyright: reportUnnecessaryTypeIgnoreComment=error

from __future__ import annotations

import asyncio
import json
import sys
from typing import Any

import httpx

sys.path.insert(0, sys.argv[1])

from enums._base_client import APIResponseValidationError  # noqa: E402
from enums.client import AsyncClient, Client  # noqa: E402
from enums.types.account import Account  # noqa: E402

seen: list[httpx.Request] = []
answer: dict[str, Any] = {}


def handler(request: httpx.Request) -> httpx.Response:
    seen.append(request)

    return httpx.Response(200, content=json.dumps(answer["body"]).encode())


transport = httpx.MockTransport(handler)
client = Client(base_url="https://api.test", http_client=httpx.Client(transport=transport))
async_client = AsyncClient(base_url="https://api.test", http_client=httpx.AsyncClient(transport=transport))


def same(result: Any, want: Any) -> bool:
    """Equal, and of the same type: `1 == True` in Python."""
    return type(result) is type(want) and result == want


def check_request() -> None:
    """Each enum value goes out as the document writes it."""
    answer["body"] = {"deleted": False, "level": 2, "flag": 0}

    account = client.accounts.create_api_accounts_level(
        2, deleted=False, page=0, x_dry_run=True, body=Account(deleted=False, level=1, flag=0)
    )

    request = seen[-1]
    assert request.url.path == "/accounts/2", request.url
    # `false` and `0` are values, and they are sent.
    assert request.url.params["deleted"] == "false" and request.url.params["page"] == "0", request.url
    assert request.headers["x-dry-run"] == "true"

    # In a union, a valid value keeps its type on the wire: `0` stays a number, and `false` a boolean.
    assert request.content == b'{"deleted":false,"level":1,"flag":0}', request.content

    client.accounts.create_api_accounts_level(1, body=Account(deleted=False, level=2, flag=False))
    assert seen[-1].content == b'{"deleted":false,"level":2,"flag":false}', seen[-1].content
    assert "deleted" not in seen[-1].url.params and "x-dry-run" not in seen[-1].headers

    # The response: the same rule.
    assert same(account.deleted, False) and same(account.level, 2) and same(account.flag, 0)

    answer["body"] = {"deleted": False, "level": 1, "flag": False}
    assert same(client.accounts.create_api_accounts_level(1, body=account).flag, False)


def check_number_beside_an_enum() -> None:
    """What "Changed in 0.4.0" says: an integer outside an integer enum, beside a number, is a float."""
    large = 12345678901234567

    # A response.
    answer["body"] = {"deleted": False, "level": 1, "count": 5, "total": 5}
    account = client.accounts.create_api_accounts_level(1, body=Account(deleted=False, level=1))
    assert same(account.count, 5.0), account.count
    # With a plain integer in the union, the integer stays.
    assert same(account.total, 5), account.total

    answer["body"] = {"deleted": False, "level": 1, "count": large, "total": large}
    account = client.accounts.create_api_accounts_level(1, body=Account(deleted=False, level=1))
    assert same(account.count, 1.2345678901234568e16) and same(account.total, large), account

    # A value of the enum is not changed.
    answer["body"] = {"deleted": False, "level": 1, "count": 1, "total": 1}
    account = client.accounts.create_api_accounts_level(1, body=Account(deleted=False, level=1))
    assert same(account.count, 1) and same(account.total, 1)

    # A body: the model has the float when it is made, and that is what is sent.
    client.accounts.create_api_accounts_level(1, body=Account(deleted=False, level=1, count=large, total=large))
    assert seen[-1].content == b'{"deleted":false,"level":1,"count":1.2345678901234568e+16,"total":12345678901234567}', seen[-1].content


def check_response() -> None:
    """A response with a value outside an enum, or an equal value of another type, is an error."""
    body = Account(deleted=False, level=1)

    for wrong in (
        {"deleted": True, "level": 1},
        {"deleted": 0, "level": 1},
        {"deleted": False, "level": 3},
        {"deleted": False, "level": True},
        {"deleted": False, "level": "1"},
    ):
        answer["body"] = wrong

        try:
            result = client.accounts.create_api_accounts_level(1, body=body)
        except APIResponseValidationError as error:
            assert error.response.status_code == 200
            # The errors can be written as JSON.
            json.dumps(error.errors, default=str)
        else:
            raise AssertionError((wrong, "gave", result))

    # An inline enum that can be `null`.
    for value, want in ((0, 0), (1, 1), (None, None)):
        answer["body"] = value
        assert same(client.accounts.get_api_flags(), want), value

    for wrong in (2, False, True, "0"):
        answer["body"] = wrong

        try:
            result = client.accounts.get_api_flags()
        except APIResponseValidationError:
            pass
        else:
            raise AssertionError((wrong, "gave", result))


async def check_async() -> None:
    answer["body"] = {"deleted": False, "level": 2}
    account = await async_client.accounts.create_api_accounts_level(2, deleted=False, body=Account(deleted=False, level=2))
    assert same(account.level, 2) and seen[-1].url.params["deleted"] == "false"

    answer["body"] = {"deleted": True, "level": 2}

    try:
        await async_client.accounts.create_api_accounts_level(2, body=account)
    except APIResponseValidationError:
        pass
    else:
        raise AssertionError("a value outside the enum passed")

    answer["body"] = None
    assert await async_client.accounts.get_api_flags() is None


def refused_by_pyright() -> None:
    """A type checker sees the enum of a parameter. pydantic does not check a parameter when a method is called."""
    client.accounts.create_api_accounts_level(1, body=Account(deleted=False, level=1))
    client.accounts.create_api_accounts_level(3, body=Account(deleted=False, level=1))  # pyright: ignore[reportArgumentType]
    client.accounts.create_api_accounts_level(1, deleted=True, body=Account(deleted=False, level=1))  # pyright: ignore[reportArgumentType]

    flag = client.accounts.get_api_flags()
    print(flag + 1)  # pyright: ignore[reportOptionalOperand]


def check_parameters_are_not_checked() -> None:
    """What the README says: a value outside the enum of a parameter is sent as it is."""
    answer["body"] = {"deleted": False, "level": 1}
    client.accounts.create_api_accounts_level(3, body=Account(deleted=False, level=1))  # pyright: ignore[reportArgumentType]
    assert seen[-1].url.path == "/accounts/3"


check_request()
check_number_beside_an_enum()
check_response()
asyncio.run(check_async())
check_parameters_are_not_checked()
print("ok")
