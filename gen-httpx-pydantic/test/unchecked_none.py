"""pyright must refuse this file: it uses a result that can be `None` and does not check for it."""

from strict.client import AsyncClient, Client


def read_id(client: Client) -> int:
    return client.answers.get_api_mixed().id


async def read_id_async(client: AsyncClient) -> int:
    return (await client.answers.get_api_mixed()).id


print("ok")
