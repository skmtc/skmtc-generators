"""Calls the generated pet store SDK against a fake server.

Run it with the folder that holds the `petstore` package on the path:
    python sdk_check.py <folder>
"""

from __future__ import annotations

import asyncio
import json
import sys
from datetime import datetime, timezone

import httpx

sys.path.insert(0, sys.argv[1])

from petstore._base_client import APIResponseValidationError, APIStatusError  # noqa: E402
from petstore.client import AsyncClient, Client  # noqa: E402
from petstore.types.new_pet import NewPet  # noqa: E402
from petstore.types.pet import Pet  # noqa: E402

PET = {"id": 7, "name": "Rex", "status": "sold", "ownerName": "Ada", "bornAt": "2026-01-02T03:04:05Z"}

seen: list[httpx.Request] = []


def handler(request: httpx.Request) -> httpx.Response:
    seen.append(request)

    if request.method == "DELETE":
        return httpx.Response(204)

    if request.url.path == "/pets" and request.method == "GET":
        return httpx.Response(200, json=[PET])

    if request.url.path == "/pets/404":
        # The document says that a pet has a name. This answer has none.
        return httpx.Response(200, json={"id": 404})

    if request.url.path == "/moved":
        return httpx.Response(301, headers={"Location": "https://api.test/pets"})

    if request.url.path == "/pets/text":
        return httpx.Response(200, text="not json")

    if request.url.path == "/store/inventory":
        return httpx.Response(200, json={"total": 3, "byStatus": {"sold": 1}})

    return httpx.Response(200, json=PET)


def check_sync() -> None:
    http = httpx.Client(base_url="https://api.test", transport=httpx.MockTransport(handler))
    client = Client(base_url="https://api.test", http_client=http)

    pets = client.pets.get_api_pets(limit=5, status="sold", x_request_id="abc")
    assert pets == [Pet.model_validate(PET)], pets
    assert pets[0].owner_name == "Ada" and pets[0].born_at is not None and pets[0].born_at.year == 2026
    assert seen[-1].url.params["limit"] == "5" and seen[-1].url.params["status"] == "sold"
    assert seen[-1].headers["X-Request-Id"] == "abc"

    # An absent optional parameter is not sent.
    client.pets.get_api_pets()
    assert "limit" not in seen[-1].url.params and "x-request-id" not in seen[-1].headers

    # A model is made with the Python name of a field whose key differs. A type
    # checker must accept this line: see the pyright run on this file.
    created = client.pets.create_api_pets(body=NewPet(name="Rex", owner_name="Ada"))
    assert created.id == 7
    # The body goes out with the keys of the wire, and without the unset field.
    assert json.loads(seen[-1].content) == {"name": "Rex", "ownerName": "Ada"}

    assert client.pets.get_api_pets_pet_id(7).name == "Rex"
    assert seen[-1].url.path == "/pets/7"

    assert client.pets.delete_api_pets_pet_id(7) is None

    inventory = client.store.get_api_store_inventory()
    assert inventory.total == 3 and inventory.by_status == {"sold": 1}

    # An answer that the document does not allow names the place and the fix.
    try:
        client.pets.get_api_pets_pet_id(404)
    except APIResponseValidationError as error:
        assert "does not match the OpenAPI document" in str(error) and "`name`: Field required" in str(error), error
        assert error.errors[0]["loc"] == ("name",) and error.response.status_code == 200
    else:
        raise AssertionError("an answer with no name passed")

    # The base client. A field that is set to None goes out as null, and a field that is not set does not go out.
    client.pets.create_api_pets(body=NewPet(name="Rex", owner_name=None))
    assert json.loads(seen[-1].content) == {"name": "Rex", "ownerName": None}

    # A dot segment would send the request to another endpoint.
    for bad in ("..", ".", ""):
        try:
            client.request("get", "/pets/{petId}", path_params={"petId": bad}, cast_to=None)
        except ValueError:
            pass
        else:
            raise AssertionError(f"the path parameter {bad!r} passed")

    # A value goes out in its JSON form: a datetime with `T`, a bool as `true`.
    client.request(
        "get",
        "/pets",
        query={"since": datetime(2026, 1, 2, 3, 4, 5, tzinfo=timezone.utc), "sold": True},
        headers={"X-Dry-Run": True},
        cast_to=None,
    )
    assert seen[-1].url.params["since"] == "2026-01-02T03:04:05Z", seen[-1].url
    assert seen[-1].url.params["sold"] == "true" and seen[-1].headers["X-Dry-Run"] == "true"

    # An answer with no body is None only for a status that the document gives no body.
    assert client.request("delete", "/pets/7", cast_to=Pet, has_body={"200": True, "204": False}) is None

    # Changed in 0.3.0: for a method that returns a value, any other empty body is an error. Before, it was None.
    try:
        client.request("delete", "/pets/7", cast_to=Pet)
    except APIResponseValidationError as error:
        assert "The body is empty" in str(error) and error.response.status_code == 204, error
    else:
        raise AssertionError("an empty body passed as a pet")

    # Changed in 0.3.0: a redirect is an error. Before, it was None.
    try:
        client.request("get", "/moved", cast_to=None)
    except APIStatusError as error:
        assert error.status_code == 301
    else:
        raise AssertionError("a redirect passed")

    # An answer that is not JSON names the request.
    try:
        client.request("get", "/pets/text", cast_to=Pet)
    except APIResponseValidationError as error:
        assert "is not JSON" in str(error), error
    else:
        raise AssertionError("an answer that is not JSON passed")

    # `base_url` and `headers` apply to a client of your own, which has another `base_url`.
    own = Client(
        base_url="https://api.test",
        headers={"Authorization": "Bearer x"},
        http_client=httpx.Client(base_url="https://caller.test", transport=httpx.MockTransport(handler)),
    )
    own.pets.get_api_pets_pet_id(7)
    assert seen[-1].headers["Authorization"] == "Bearer x" and seen[-1].url.host == "api.test"

    # A `with` block gives the client itself, with its accessors.
    with Client(base_url="https://api.test", http_client=httpx.Client(transport=httpx.MockTransport(handler))) as scoped:
        assert scoped.pets.get_api_pets_pet_id(7).id == 7

    # One resource object for each client.
    assert client.pets is client.pets


async def check_async() -> None:
    http = httpx.AsyncClient(base_url="https://api.test", transport=httpx.MockTransport(handler))
    client = AsyncClient(base_url="https://api.test", http_client=http)

    pet = await client.pets.get_api_pets_pet_id(7)
    assert pet.status == "sold"
    assert await client.pets.delete_api_pets_pet_id(7) is None


check_sync()
asyncio.run(check_async())
print("ok")
