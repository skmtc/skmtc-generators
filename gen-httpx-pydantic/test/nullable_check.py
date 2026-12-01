"""Calls the responses of `nullable.ts` against a fake server.

The known limit of the type check (#212): pyright refuses the `cast_to` of
an inline response that can be `null`, with a boolean or an integer enum.
Python still runs the call and checks the response, inline and with a
`$ref`. Run it with the folder that holds the `nullable` package on the path:
    python nullable_check.py <folder>
"""

from __future__ import annotations

import json
import sys
from typing import Callable

import httpx

sys.path.insert(0, sys.argv[1])

from nullable._base_client import APIResponseValidationError  # noqa: E402
from nullable.client import Client  # noqa: E402

answer: object = None


def handler(request: httpx.Request) -> httpx.Response:
    # The text, because `json=None` sends no body, and `null` is a body here.
    return httpx.Response(200, content=json.dumps(answer), headers={"content-type": "application/json"})


client = Client(
    base_url="https://api.test",
    http_client=httpx.Client(transport=httpx.MockTransport(handler)),
)


def reads(call: Callable[[], object], value: object) -> None:
    global answer
    answer = value
    actual = call()
    assert actual == value and type(actual) is type(value), (call, value, actual)


def refuses(call: Callable[[], object], value: object) -> None:
    global answer
    answer = value

    try:
        actual = call()
    except APIResponseValidationError:
        return

    raise AssertionError(f"{call} gave {actual!r} for {value!r}")


for flag in (client.inline_flag.get_api_inline_flag, client.ref_flag.get_api_ref_flag):
    reads(flag, True)
    reads(flag, None)
    refuses(flag, 0)

for zero in (client.inline_zero.get_api_inline_zero, client.ref_zero.get_api_ref_zero):
    reads(zero, 0)
    reads(zero, None)
    refuses(zero, False)

print("ok")
