"""Shows what the new output does with the `_base_client.py` of 0.2.0, as the README says.

Run it with the folder that holds the `strict` package on the path:
    python old_base_check.py <folder>
"""

import asyncio
import sys

import httpx

sys.path.insert(0, sys.argv[1])

from strict.client import AsyncClient, Client  # noqa: E402

seen: list[httpx.Request] = []


def answer(request: httpx.Request) -> httpx.Response:
    seen.append(request)
    return httpx.Response(200, json={"id": 7})


def check_sent() -> None:
    """The request of A has the host and the login of B: the fault is still there."""
    assert [(request.url.host, request.headers["Authorization"]) for request in seen] == [("b.test", "Bearer B")], seen
    seen.clear()


def check_type_error(error: TypeError) -> None:
    """A method that can return `None` fails, and sends nothing."""
    assert "unexpected keyword argument 'has_body'" in str(error), error
    assert seen == []


def check_sync() -> None:
    http = httpx.Client(transport=httpx.MockTransport(answer))
    a = Client(base_url="https://a.test", headers={"Authorization": "Bearer A"}, http_client=http)
    Client(base_url="https://b.test", headers={"Authorization": "Bearer B"}, http_client=http)

    assert a.answers.get_api_body200().id == 7
    check_sent()

    try:
        a.answers.get_api_mixed()
    except TypeError as error:
        check_type_error(error)
    else:
        raise AssertionError("the old base client took `has_body`")


async def check_async() -> None:
    http = httpx.AsyncClient(transport=httpx.MockTransport(answer))
    a = AsyncClient(base_url="https://a.test", headers={"Authorization": "Bearer A"}, http_client=http)
    AsyncClient(base_url="https://b.test", headers={"Authorization": "Bearer B"}, http_client=http)

    assert (await a.answers.get_api_body200()).id == 7
    check_sent()

    try:
        await a.answers.get_api_mixed()
    except TypeError as error:
        check_type_error(error)
    else:
        raise AssertionError("the old base client took `has_body`")


check_sync()
asyncio.run(check_async())
print("ok")
