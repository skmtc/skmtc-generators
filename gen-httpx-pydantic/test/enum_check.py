"""Sends and receives the enums of `enums.ts` against a fake server.

Run it with the folder that holds the `enums` package on the path:
    python enum_check.py <folder>
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import date
from typing import Callable

import httpx
from pydantic import ValidationError

sys.path.insert(0, sys.argv[1])

from enums._base_client import APIResponseValidationError  # noqa: E402
from enums.client import AsyncClient, Client  # noqa: E402
from enums.types.count import Count  # noqa: E402
from enums.types.limit import Limit  # noqa: E402
from enums.types.off import Off  # noqa: E402
from enums.types.reading import Reading  # noqa: E402
from enums.types.setting import Setting  # noqa: E402
from enums.types.window import Window  # noqa: E402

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


def check_unions() -> None:
    """A valid value of a union keeps its type and its JSON value, in a body and in a response."""
    bodies: list[tuple[bool | int, float | bool, int | bool]] = [(0, 0, True), (0, 0.0, 1), (1, 1, False), (False, False, 2)]

    for limit, ratio, mode in bodies:
        given = {"limit": limit, "limitLast": limit, "ratio": ratio, "mode": mode}
        answers(given)
        result = client.limit_body.create_api_body_limit(body=Limit.model_validate(given))
        # The types keep `0` and `False` apart. In JSON, `0` and `0.0` are one number.
        sent = json.loads(seen[-1].content)
        got = {"limit": result.limit, "limitLast": result.limit_last, "ratio": result.ratio, "mode": result.mode}

        for actual in (sent, got):
            assert all(type(actual[key]) is type(value) and actual[key] == value for key, value in given.items() if key != "ratio"), (given, actual)
            assert isinstance(actual["ratio"], bool) is isinstance(ratio, bool) and actual["ratio"] == ratio, (given, actual)

    # The class and the value of a model of a union.
    models: list[tuple[Off | Count, str]] = [(Count(v=0), '{"v":0}'), (Off(v=False), '{"v":false}')]

    for body, text in models:
        answers(json.loads(text))
        result_model = client.model_body.create_api_body_model(body=body)
        assert seen[-1].content.decode() == text, seen[-1].content
        assert type(result_model) is type(body) and result_model.model_dump_json() == text, result_model

    # A value that the document does not allow: the `int` converts `True`.
    answers({"limit": True, "limitLast": True, "ratio": 0.5, "mode": 1})
    converted = client.limit_body.create_api_body_limit(body=Limit.model_validate(answer))
    assert seen[-1].content == b'{"limit":1,"limitLast":1,"ratio":0.5,"mode":1}', seen[-1].content
    assert type(converted.limit) is int and converted.limit == 1, converted

    # The errors of a union can be written as JSON too.
    answers({"limit": "x", "limitLast": 1, "ratio": 0.5, "mode": "x"})

    try:
        client.limit_body.create_api_body_limit(body=Limit(limit=0, limit_last=0, ratio=0.5, mode=1))
    except APIResponseValidationError as error:
        errors = json.loads(json.dumps(error.errors))
        # The README shows this place. The text in it is the check and the enum.
        assert errors[0]["type"] == "only_bool", errors
        assert errors[0]["loc"] == ["limit", "function-before[_only_bool(), literal[False]]"], errors
    else:
        raise AssertionError("the response 'x' passed")


def check_order() -> None:
    """The order of unions in Python's cache (#212), as it is today: #212 changes it.

    `end` is `int | date | Annotated[Literal[False], OnlyBool]`, which keeps
    `86400.0` as a number alone. pydantic makes `start`, with `date` first,
    before it, and Python's cache gives that order to `end`. This script is a
    process of its own, and nothing makes these members before `Window`.
    """
    answers({"start": 86400.0, "end": 86400.0})
    window = client.window_body.create_api_body_window(body=Window.model_validate(answer))
    assert seen[-1].content == b'{"start":"1970-01-02","end":"1970-01-02"}', seen[-1].content
    assert window.end == date(1970, 1, 2), window

    # An integer without `.0` does not change.
    answers({"start": 86400, "end": 86400})
    window = client.window_body.create_api_body_window(body=Window.model_validate(answer))
    assert seen[-1].content == b'{"start":86400,"end":86400}', seen[-1].content
    assert window.end == 86400, window


def check_only_number() -> None:
    """The third limit: an integer that only the `number` member allows becomes a `float`.

    `value` is `oneOf` of `[1, 2]` and a `number`. A large integer loses
    digits in a body and in a response, as with each `number`.
    """
    answers({"value": 12345678901234567})
    reading = client.reading_body.create_api_body_reading(body=Reading.model_validate({"value": 12345678901234567}))
    assert seen[-1].content == b'{"value":1.2345678901234568e+16}', seen[-1].content
    assert type(reading.value) is float and reading.value != 12345678901234567, reading

    # A value of the enum stays an integer.
    answers({"value": 2})
    reading = client.reading_body.create_api_body_reading(body=Reading.model_validate({"value": 2}))
    assert seen[-1].content == b'{"value":2}', seen[-1].content
    assert type(reading.value) is int and reading.value == 2, reading


def check_body_models() -> None:
    """A body model checks its values when it is made."""
    for wrong in ({"level": "1"}, {"level": True}, {"flag": 1}, {"off": 0}, {"zero": False}):
        try:
            Setting.model_validate({**SETTING, **wrong})
        except ValidationError:
            continue

        raise AssertionError(f"a body model accepted {wrong}")


def fails(
    call: Callable[[], object],
    value: object,
    place: tuple[str | int, ...],
    error_type: str = "literal_error",
) -> None:
    answers(value)

    try:
        result = call()
    except APIResponseValidationError as error:
        assert error.errors[0]["loc"] == place and error.errors[0]["type"] == error_type, error.errors
        # An application can log the errors, or return them, as JSON.
        assert json.loads(json.dumps(error.errors))[0]["type"] == error_type, error.errors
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
    fails(send, {**SETTING, "flag": "true"}, ("flag",), "only_bool")
    fails(send, {**SETTING, "level": "1"}, ("level",))

    # Python sees `1` and `True` as equal. The checks refuse one for the other.
    fails(send, {**SETTING, "flag": 1}, ("flag",), "only_bool")
    fails(send, {**SETTING, "off": 0}, ("off",), "only_bool")
    fails(send, {**SETTING, "level": True}, ("level",), "not_bool")
    fails(send, {**SETTING, "zero": False}, ("zero",), "not_bool")

    # `1.0` is the number `1` in JSON.
    answers({**SETTING, "level": 1.0})
    assert send().model_dump_json() == '{"flag":true,"off":false,"level":1,"zero":0}'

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
check_received()
asyncio.run(check_async())
check_unions()
check_order()
check_only_number()
check_body_models()
print("ok")
