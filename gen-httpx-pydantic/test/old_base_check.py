"""Shows what a project gets when it generates with 0.3.0 and keeps the `_base_client.py` of 0.2.0.

The faults of 0.2.0 stay, because they are in that file. A method that can
return `None` for one success status fails when it is called.

Run it with the folder that holds the `responses` package on the path:
    python old_base_check.py <folder>
"""

from __future__ import annotations

import sys

import httpx

sys.path.insert(0, sys.argv[1])

from responses.client import Client  # noqa: E402

seen: list[httpx.Request] = []


def handler(request: httpx.Request) -> httpx.Response:
    seen.append(request)

    return httpx.Response(200, json={"name": "Rex"})


http = httpx.Client(transport=httpx.MockTransport(handler))
a = Client(base_url="https://a.test", headers={"Authorization": "Bearer A", "X-Api-Key": "key-a"}, http_client=http)
b = Client(base_url="https://b.test", headers={"Authorization": "Bearer B"}, http_client=http)

# The fault stays: a request of A goes to the host of B, with the login of B and the key of A.
assert a.things.create_api_created().name == "Rex"
assert str(seen[-1].url) == "https://b.test/created", seen[-1].url
assert seen[-1].headers["authorization"] == "Bearer B" and seen[-1].headers["x-api-key"] == "key-a"

# The old `request` does not take `has_body`.
try:
    a.things.get_api_both()
except TypeError as error:
    assert "has_body" in str(error), error
else:
    raise AssertionError("the old base client took `has_body`")

assert len(seen) == 1

print("ok")
