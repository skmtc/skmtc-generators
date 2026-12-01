"""Calls the names SDK with a fake transport.

A Python name can be the name on the wire of something else. This checks that
each parameter goes out under its own name, and that a response key fills
the field of that key.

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
    """Each parameter goes out under its own name on the wire."""
    answer["body"] = {}
    client.things.get_api_things_user_id(
        "path user-id",
        user_id=5,
        x_trace="query x_trace",
        x_trace_2="header X-Trace",
        id="query id",
        id_3="header id",
        id_2="query id_2",
        body_3="query body",
        body_2="query body_2",
        limit=10,
        page=2,
    )

    request = seen[-1]
    assert request.url.raw_path.startswith(b"/things/path%20user-id?"), request.url.raw_path
    assert dict(request.url.params) == {
        "user_id": "5",
        "x_trace": "query x_trace",
        "id": "query id",
        "id_2": "query id_2",
        "body": "query body",
        "body_2": "query body_2",
        # Each of these is in the document two times. The value is sent, one time.
        "limit": "10",
        "page": "2",
    }, request.url.params
    assert request.url.params.get_list("limit") == ["10"] and request.url.params.get_list("page") == ["2"]
    assert request.headers["x-trace"] == "header X-Trace" and request.headers["id"] == "header id"


def check_response() -> None:
    """A response key fills the field of that key, and no other one."""
    answer["body"] = {"@id": "k", "id": "7", "shipTo": "home", "child": {"id": "c"}}
    thing = client.things.get_api_things_user_id("a")
    assert thing.id_2 == "k" and thing.id == "7" and thing.ship_to == "home" and not thing.model_extra
    assert thing.child is not None and thing.child.id == "c" and thing.child.id_2 is None
    # The model writes what it read: `id` is not also written as `@id`.
    assert json.loads(thing.model_dump_json(by_alias=True, exclude_unset=True)) == answer["body"]

    # Code makes a model with the Python names, and it goes out with the keys of the wire.
    made = Thing(id="7", id_2="k", ship_to="home")
    assert json.loads(made.model_dump_json(by_alias=True, exclude_unset=True)) == {"@id": "k", "id": "7", "shipTo": "home"}

    # The limit that the README names: a key that the document does not name, and that is the
    # Python name of a field, fills that field. pydantic reads a field by its key and by its name.
    answer["body"] = {"ship_to": "by its name"}
    assert client.things.get_api_things_user_id("a").ship_to == "by its name"


async def check_async() -> None:
    answer["body"] = {"@id": "k", "id": "7"}
    thing = await async_client.things.get_api_things_user_id("a", user_id=5, id_3="header id")
    assert thing.id_2 == "k" and thing.id == "7"
    assert seen[-1].url.params["user_id"] == "5" and seen[-1].headers["id"] == "header id"


check_parameters()
check_response()
asyncio.run(check_async())
print("ok")
