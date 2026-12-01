"""Sends and receives the enums of `enums.ts` against a fake server.

Run it with the folder that holds the `enums` package on the path:
    python enum_check.py <folder>
"""

from __future__ import annotations

import asyncio
import json
import sys
from typing import Callable

import httpx
from pydantic import ValidationError

sys.path.insert(0, sys.argv[1])

from enums._base_client import APIResponseValidationError  # noqa: E402
from enums.client import AsyncClient, Client  # noqa: E402
from enums.types.limit import Limit  # noqa: E402
from enums.types.setting import Setting  # noqa: E402

SETTING: dict[str, object] = {"flag": True, "off": False, "level": 2, "zero": 0}

seen: list[httpx.Request] = []
answer: object = None


def handler(request: httpx.Request) -> httpx.Response:
    seen.append(request)

    return httpx.Response(204) if answer is None else httpx.Response(200, json=answer)


def answers(value: object) -> None:
    global answer
    answer = value


client = Client(
    base_url="https://api.test",
    http_client=httpx.Client(transport=httpx.MockTransport(handler)),
)


def check_sent() -> None:
    """Each value of an enum is sent as it is. `False` and `0` are values, and they are sent."""
    answers(None)

    client.path.get_api_path_flag_off_level_zero(True, False, 2, 0)
    assert seen[-1].url.path == "/path/true/false/2/0", seen[-1].url

    client.query.get_api_query(flag=True, off=False, level=2, zero=0)
    assert dict(seen[-1].url.params) == {"flag": "true", "off": "false", "level": "2", "zero": "0"}, seen[-1].url

    client.header.get_api_header(x_flag=True, x_off=False, x_level=2, x_zero=0)
    sent = {name: seen[-1].headers[name] for name in ("X-Flag", "X-Off", "X-Level", "X-Zero")}
    assert sent == {"X-Flag": "true", "X-Off": "false", "X-Level": "2", "X-Zero": "0"}, sent

    client.flag_body.create_api_body_flag(body=True)
    assert seen[-1].content == b"true", seen[-1].content
    client.level_body.create_api_body_level(body=2)
    assert seen[-1].content == b"2", seen[-1].content

    answers(SETTING)
    setting = client.body.create_api_body(body=Setting(flag=True, off=False, level=2, zero=0))
    # The text is compared: `True == 1` in Python.
    assert json.dumps(json.loads(seen[-1].content)) == json.dumps(SETTING), seen[-1].content
    assert setting.flag is True and setting.off is False and setting.level == 2 and setting.zero == 0


def check_limits() -> None:
    """What the README says about a body model, which checks its values when it is made."""
    # In `Literal[False] | int`, the `Literal` comes first and takes `0`.
    answers({"limit": 0})
    result = client.limit_body.create_api_body_limit(body=Limit(limit=0))
    assert json.dumps(json.loads(seen[-1].content)) == '{"limit": false}', seen[-1].content
    assert result.limit is False, result

    try:
        Setting.model_validate({**SETTING, "level": "1"})
    except ValidationError:
        pass
    else:
        raise AssertionError("a body model accepted text")


def fails(call: Callable[[], object], value: object, place: tuple[str | int, ...]) -> None:
    answers(value)

    try:
        result = call()
    except APIResponseValidationError as error:
        assert error.errors[0]["loc"] == place and error.errors[0]["type"] == "literal_error", error.errors
    else:
        raise AssertionError(f"the response {value!r} gave {result!r}")


def check_received() -> None:
    def send() -> Setting:
        return client.body.create_api_body(body=Setting(flag=True, off=False, level=2, zero=0))

    # A value that the API adds later fails the response.
    fails(send, {**SETTING, "flag": False}, ("flag",))
    fails(send, {**SETTING, "off": True}, ("off",))
    fails(send, {**SETTING, "level": 3}, ("level",))
    fails(send, {**SETTING, "zero": 1}, ("zero",))

    # Text is not a value.
    fails(send, {**SETTING, "flag": "true"}, ("flag",))
    fails(send, {**SETTING, "level": "1"}, ("level",))

    # Python sees `1`, `1.0` and `True` as equal.
    answers({"flag": 1, "off": 0, "level": True, "zero": False})
    equal = send()
    assert equal.model_dump_json() == '{"flag":true,"off":false,"level":1,"zero":0}', equal

    # A response with no model, an array, and an inline class.
    answers(True)
    assert client.flag_response.get_api_response_flag() is True
    fails(client.flag_response.get_api_response_flag, False, ())
    answers([1, 2])
    assert client.levels_response.get_api_response_levels() == [1, 2]
    fails(client.levels_response.get_api_response_levels, [1, 99], (1,))
    answers({"deleted": True})
    assert client.inline_response.get_api_response_inline().deleted is True
    fails(client.inline_response.get_api_response_inline, {"deleted": False}, ("deleted",))


async def check_async() -> None:
    http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    async_client = AsyncClient(base_url="https://api.test", http_client=http)

    answers(True)
    assert await async_client.flag_response.get_api_response_flag() is True

    answers(False)
    try:
        await async_client.flag_response.get_api_response_flag()
    except APIResponseValidationError:
        pass
    else:
        raise AssertionError("the response False passed")


check_sent()
check_limits()
check_received()
asyncio.run(check_async())
print("ok")
