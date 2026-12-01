"""Calls the names SDK with a fake transport.

A Python name can be the name on the wire of something else. This checks that
each parameter goes out under its own name, and that a response key fills
only the field of that key.

Run it with the folder that holds the `names` package on the path:
    python names_sdk_check.py <folder>
"""

from __future__ import annotations

import asyncio
import json
import sys
from typing import Any

import httpx

sys.path.insert(0, sys.argv[1])

from names.client import AsyncClient, Client  # noqa: E402
from names.types.thing import Thing  # noqa: E402

seen: list[httpx.Request] = []
answer: dict[str, Any] = {}


def handler(request: httpx.Request) -> httpx.Response:
    seen.append(request)

    return httpx.Response(200, content=json.dumps(answer["body"]).encode())


transport = httpx.MockTransport(handler)
client = Client(base_url="https://api.test", http_client=httpx.Client(transport=transport))
async_client = AsyncClient(base_url="https://api.test", http_client=httpx.AsyncClient(transport=transport))


def check_parameters() -> None:
    """`user_id` is the query parameter of that name, and the path parameter `user-id` is `user_id_2`."""
    answer["body"] = {}
    client.things.get_api_things_user_id("in-the-path", user_id=5, x_trace="in-the-query", x_trace_2="in-the-header")

    request = seen[-1]
    assert request.url.path == "/things/in-the-path", request.url
    assert request.url.params["user_id"] == "5" and request.url.params["x_trace"] == "in-the-query", request.url
    assert request.headers["x-trace"] == "in-the-header"


def check(thing: Thing) -> None:
    """The answer `{"id": "7", "id_2": "x", "ship_to": "y", "child": {…the same…}}`."""
    for part in (thing, thing.child):
        assert part is not None
        # `id` is the field of the key `id`. Before, it was also the field of the key `@id`.
        assert part.id == "7"
        # `id_2` and `ship_to` are the Python names of the fields with the keys `@id` and `shipTo`. The
        # document does not name them as keys, so they are extra keys, and those two fields are not set.
        assert part.model_dump(by_alias=True, exclude_unset=True).get("@id") is None, part
        assert part.model_dump(by_alias=True, exclude_unset=True).get("shipTo") is None, part
        assert part.model_extra is not None
        assert part.model_extra["id_2"] == "x" and part.model_extra["ship_to"] == "y", part.model_extra


def check_response() -> None:
    inner = {"id": "7", "id_2": "x", "ship_to": "y"}
    answer["body"] = {**inner, "child": inner}
    check(client.things.get_api_things_user_id("a"))

    # The keys of the wire fill their fields.
    answer["body"] = {"@id": "k", "id": "7", "shipTo": "home", "child": {"@id": "c"}}
    thing = client.things.get_api_things_user_id("a")
    assert thing.id_2 == "k" and thing.id == "7" and thing.ship_to == "home" and not thing.model_extra
    assert thing.child is not None and thing.child.id_2 == "c" and thing.child.id is None

    # Code still makes a model with the Python names, and it goes out with the keys of the wire.
    made = Thing(id="7", id_2="k", ship_to="home")
    assert json.loads(made.model_dump_json(by_alias=True, exclude_unset=True)) == {"@id": "k", "id": "7", "shipTo": "home"}


async def check_async() -> None:
    inner = {"id": "7", "id_2": "x", "ship_to": "y"}
    answer["body"] = {**inner, "child": inner}
    check(await async_client.things.get_api_things_user_id("a", user_id=5))
    assert seen[-1].url.params["user_id"] == "5" and seen[-1].url.path == "/things/a"


check_parameters()
check_response()
asyncio.run(check_async())
print("ok")
