/**
 * Engine gate: the pet store runs through the real pipeline with both
 * generators. It covers path, query and header parameters, a `$ref` body,
 * a `$ref` and an inline response, an operation with no response body,
 * and two resources.
 *
 * `test/sdk_check.py` calls this same output against a fake server.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { generate } from './test/generate.ts'
import { edge } from './test/edge.ts'
import { enums } from './test/enums.ts'
import { names } from './test/names.ts'
import { petstore } from './test/petstore.ts'
import { responses } from './test/responses.ts'

Deno.test('one module for each resource, one for the clients, and the models', () => {
  const { artifacts, manifest } = generate(petstore)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  assertEquals(Object.keys(artifacts).toSorted(), [
    'client.py',
    'resources/pets.py',
    'resources/store.py',
    'types/new_pet.py',
    'types/pet.py',
    'types/pet_status.py',
  ])
})

Deno.test('a resource imports each model it names, once', () => {
  const { artifacts } = generate(petstore)

  // The header is the first thing to check: a missing import means a
  // string swallowed a snippet. Pet is named in eight places.
  assertStringIncludes(
    artifacts['resources/pets.py'],
    `from __future__ import annotations

from .._resource import AsyncAPIResource, SyncAPIResource
from ..types.new_pet import NewPet
from ..types.pet import Pet
from ..types.pet_status import PetStatus


class PetsResource(SyncAPIResource):
    """Everything about your pets."""
`,
  )
})

Deno.test('a method takes path parameters by position and the others by name', () => {
  const { artifacts } = generate(petstore)

  const pets = artifacts['resources/pets.py']

  assertStringIncludes(
    pets,
    `    def get_api_pets(self, *, limit: int | None = None, status: PetStatus | None = None, x_request_id: str | None = None) -> list[Pet]:
        """List the pets."""
        return self._client.request("get", "/pets", query={"limit": limit, "status": status}, headers={"X-Request-Id": x_request_id}, cast_to=list[Pet])
`,
  )
  assertStringIncludes(
    pets,
    `    def get_api_pets_pet_id(self, pet_id: int) -> Pet:
        """Find a pet by its id."""
        return self._client.request("get", "/pets/{petId}", path_params={"petId": pet_id}, cast_to=Pet)
`,
  )
})

Deno.test('a body is a required parameter by name', () => {
  const { artifacts } = generate(petstore)

  assertStringIncludes(
    artifacts['resources/pets.py'],
    `    def create_api_pets(self, *, body: NewPet) -> Pet:
        """Add a pet."""
        return self._client.request("post", "/pets", body=body, cast_to=Pet)
`,
  )
})

Deno.test('an operation with no response body returns None', () => {
  const { artifacts } = generate(petstore)

  assertStringIncludes(
    artifacts['resources/pets.py'],
    `    def delete_api_pets_pet_id(self, pet_id: int) -> None:
        return self._client.request("delete", "/pets/{petId}", path_params={"petId": pet_id}, cast_to=None)
`,
  )
})

Deno.test('the async class has the same methods as async def with await', () => {
  const { artifacts } = generate(petstore)

  assertStringIncludes(
    artifacts['resources/pets.py'],
    `class AsyncPetsResource(AsyncAPIResource):
    """Everything about your pets."""

    async def get_api_pets(self, *, limit: int | None = None, status: PetStatus | None = None, x_request_id: str | None = None) -> list[Pet]:
        """List the pets."""
        return await self._client.request("get", "/pets", query=`,
  )
})

Deno.test('an inline response is a class in the module of its resource', () => {
  const { artifacts } = generate(petstore)

  const store = artifacts['resources/store.py']

  assertStringIncludes(
    store,
    `class StoreInventoryGetResponse200(BaseModel):
    total: int

    by_status: dict[str, int] | None = Field(default=None, validation_alias="byStatus", serialization_alias="byStatus")
`,
  )
  assertStringIncludes(
    store,
    'def get_api_store_inventory(self) -> StoreInventoryGetResponse200:',
  )
  // Both flavors name it, and it is declared once.
  assertEquals(store.match(/class StoreInventoryGetResponse200/g)?.length, 1)
})

Deno.test('each client has one accessor for each resource', () => {
  const { artifacts } = generate(petstore)

  // The trap: four operations share the `pets` resource. Each one adds to
  // the client, and the accessor must be there once.
  assertEquals(
    artifacts['client.py'],
    `from __future__ import annotations

from functools import cached_property

from ._base_client import AsyncAPIClient, SyncAPIClient
from .resources.pets import AsyncPetsResource, PetsResource
from .resources.store import AsyncStoreResource, StoreResource


class Client(SyncAPIClient):
    @cached_property
    def pets(self) -> PetsResource:
        return PetsResource(self)

    @cached_property
    def store(self) -> StoreResource:
        return StoreResource(self)


class AsyncClient(AsyncAPIClient):
    @cached_property
    def pets(self) -> AsyncPetsResource:
        return AsyncPetsResource(self)

    @cached_property
    def store(self) -> AsyncStoreResource:
        return AsyncStoreResource(self)
`,
  )
})

Deno.test('two parameters that give one Python name are two parameters', () => {
  const request = generate(edge).artifacts['resources/request_.py']

  // The trap: `id` is in the path and in the query, and Python refuses two
  // parameters of one name. `list` and `body` are names of the method
  // already: `cast_to=list[str]` and the request body.
  assertStringIncludes(
    request,
    'def get_api_users_id(self, id: str, *, id_2: str | None = None, list_2: str | None = None, body_2: str | None = None) -> list[str]:',
  )
  // The key is the name on the wire.
  assertStringIncludes(
    request,
    'path_params={"id": id}, query={"id": id_2, "list": list_2, "body": body_2}, cast_to=list[str])',
  )
})

Deno.test('a tag named as a member of the base client does not replace it', () => {
  const client = generate(edge).artifacts['client.py']

  // The trap: each generated method calls `self._client.request`.
  assertStringIncludes(client, '    def request_(self) -> RequestResource:')
  assertEquals(client.includes('def request('), false)
})

Deno.test('an operation whose body or response is not JSON gets no method', () => {
  const files = generate(edge).artifacts['resources/files.py']

  // A multipart upload and a binary download: a method that sends no file,
  // or returns None for the bytes, is worse than no method.
  assertEquals(files.includes('create_api_files'), false)
  assertEquals(files.includes('get_api_files'), false)
  // A 200 with no body beside a binary 202: `None` for the 202 would lose its body.
  assertEquals(files.includes('update_api_files'), false)
  assertEquals(files.includes('put'), false)
  assertStringIncludes(files, 'def delete_api_files(self) -> None:')
})

const toResponse = (property: string, type: string) => ({
  description: 'ok',
  content: {
    'application/json': {
      schema: { type: 'object', required: [property], properties: { [property]: { type } } },
    },
  },
})

const toResponsesDocument = (responses: Record<string, unknown>, paths: Record<string, string>) => ({
  openapi: '3.0.3',
  info: { title: 'Responses', version: '1.0.0' },
  paths: Object.fromEntries(
    Object.entries(paths).map(([path, response]) => [
      path,
      { get: { tags: ['things'], responses: { '200': { $ref: `#/components/responses/${response}` } } } },
    ]),
  ),
  components: { responses },
})

Deno.test('two responses that are named as keywords are two inline classes', () => {
  // The trap: `content` and `schema` are keywords of the document too. Read
  // as keywords, both responses gave `Response`, and `/b` returned the
  // class of `/a`, with its fields.
  const { artifacts } = generate(
    toResponsesDocument(
      { content: toResponse('alpha', 'string'), schema: toResponse('beta', 'integer') },
      { '/a': 'content', '/b': 'schema' },
    ),
  )

  const things = artifacts['resources/things.py']

  assertStringIncludes(things, 'def get_api_a(self) -> ResponseContent:')
  assertStringIncludes(things, 'def get_api_b(self) -> ResponseSchema:')
  assertStringIncludes(things, 'class ResponseContent(BaseModel):\n    alpha: str\n')
  assertStringIncludes(things, 'class ResponseSchema(BaseModel):\n    beta: int\n')
})

Deno.test('one response that two operations of a resource refer to is one inline class', () => {
  // One schema reached on two walks: the second walk gets the class of the
  // first, and the run does not stop.
  const { artifacts, manifest } = generate(
    toResponsesDocument({ Found: toResponse('alpha', 'string') }, { '/a': 'Found', '/b': 'Found' }),
  )

  const things = artifacts['resources/things.py']

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)
  assertStringIncludes(things, 'def get_api_a(self) -> ResponseFound:')
  assertStringIncludes(things, 'def get_api_b(self) -> ResponseFound:')
  assertEquals(things.split('class ResponseFound(BaseModel)').length, 2)
})

Deno.test('an inline schema has one name in the model generator and in the SDK generator', () => {
  // A model with an inline child, and an operation with an inline response
  // that has an inline child of its own and refers to the model.
  const { artifacts, manifest } = generate({
    openapi: '3.0.3',
    info: { title: 'Both', version: '1.0.0' },
    paths: {
      '/orders': {
        get: {
          tags: ['orders'],
          responses: {
            '200': {
              description: 'ok',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['page', 'first'],
                    properties: {
                      page: { type: 'object', required: ['next'], properties: { next: { type: 'string' } } },
                      first: { $ref: '#/components/schemas/Order' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        Order: {
          type: 'object',
          required: ['shipTo'],
          properties: { shipTo: { type: 'object', required: ['city'], properties: { city: { type: 'string' } } } },
        },
      },
    },
  })

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  const orders = artifacts['resources/orders.py']

  // The class of the model's child is in the module of the model, once.
  assertStringIncludes(artifacts['types/order.py'], 'class OrderShipTo(BaseModel):\n    city: str\n')
  assertEquals(orders.includes('OrderShipTo'), false)
  assertStringIncludes(orders, 'from ..types.order import Order\n')

  // The classes of the response are in the module of the resource.
  assertStringIncludes(orders, 'def get_api_orders(self) -> OrdersGetResponse200:')
  assertStringIncludes(orders, 'class OrdersGetResponse200Page(BaseModel):\n    next: str\n')
  assertStringIncludes(orders, 'class OrdersGetResponse200(BaseModel):\n    page: OrdersGetResponse200Page\n\n    first: Order\n')
})

Deno.test('a response named as a keyword has its name in its class, also when it is the only one', () => {
  // Changed in 0.2.0. The response `items` gave `ResponseItem`, the name of
  // an item of a response, and `schema` gave `Response`. A name does not
  // depend on which other schemas the document has.
  const { artifacts } = generate(
    toResponsesDocument(
      { items: toResponse('alpha', 'string'), schema: toResponse('beta', 'integer') },
      { '/a': 'items', '/b': 'schema' },
    ),
  )

  const things = artifacts['resources/things.py']

  assertStringIncludes(things, 'def get_api_a(self) -> ResponseItems:')
  assertStringIncludes(things, 'class ResponseItems(BaseModel):\n    alpha: str\n')
  assertStringIncludes(things, 'def get_api_b(self) -> ResponseSchema:')
  assertStringIncludes(things, 'class ResponseSchema(BaseModel):\n    beta: int\n')
})

Deno.test('a response class with the name of a model that its resource imports stops the run', () => {
  // New in 0.2.0: the response `schema` is now `ResponseSchema`, which is
  // also the name of a component here. With 0.1.1 the response was
  // `Response`, and this document gave a correct SDK.
  const document = toResponsesDocument({ schema: toResponse('alpha', 'string') }, { '/a': 'schema' })

  const { artifacts, manifest } = generate({
    ...document,
    paths: {
      ...document.paths,
      '/b': {
        get: {
          tags: ['things'],
          responses: {
            '200': {
              description: 'ok',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ResponseSchema' } } },
            },
          },
        },
      },
    },
    components: {
      ...document.components,
      schemas: { ResponseSchema: { type: 'object', required: ['beta'], properties: { beta: { type: 'integer' } } } },
    },
  })

  assertEquals(Object.keys(artifacts), [])
  ;[
    'RUN_FAILED',
    "'@/resources/things.py' binds the name 'ResponseSchema' twice",
    'a definition of this file',
    "the import from '@/types/response_schema.py'",
  ].forEach((part) => assertStringIncludes(JSON.stringify(manifest.parseIssues), part))
})

Deno.test('two tags that give one module, with two paths that give one class name, fail the run', () => {
  // The trap: `APIKey` and `ApiKey` both give `resources/api_key.py`, and
  // `/a/{id}` and `/a/id` both give `AIdGetResponse200`. The method of the
  // second tag returned the class of the first, with its fields.
  const toGet = (tag: string, property: string, type: string, parameters: unknown[]) => ({
    get: { tags: [tag], parameters, responses: { '200': toResponse(property, type) } },
  })

  const { artifacts, manifest } = generate({
    openapi: '3.0.3',
    info: { title: 'Tags', version: '1.0.0' },
    paths: {
      '/a/{id}': toGet('APIKey', 'alpha', 'string', [
        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
      ]),
      '/a/id': toGet('ApiKey', 'beta', 'integer', []),
    },
  })

  assertEquals(Object.keys(artifacts), [])
  ;[
    "'@/resources/api_key.py' has two schemas for the class 'AIdGetResponse200'",
    '#/paths/~1a~1{id}/get/responses/200/content/application~1json/schema',
    '#/paths/~1a~1id/get/responses/200/content/application~1json/schema',
  ].forEach((part) => assertStringIncludes(JSON.stringify(manifest), part))
})

// `test/response_check.py` calls these methods with each status.
Deno.test('a method that has a success status with no body, and one with a body, can return None and says which has a body', () => {
  const { artifacts, manifest } = generate(responses)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  const things = artifacts['resources/things.py']

  // The body is parsed as `Pet`: a JSON `null` is not an empty body.
  assertStringIncludes(
    things,
    `    def get_api_both(self) -> Pet | None:
        return self._client.request("get", "/both", cast_to=Pet, has_body={"200": True, "204": False})
`,
  )

  assertStringIncludes(
    things,
    `    async def get_api_both(self) -> Pet | None:
        return await self._client.request("get", "/both", cast_to=Pet, has_body={"200": True, "204": False})
`,
  )

  // The type is of the first status with a body, also when a lower one has none.
  assertStringIncludes(
    things,
    `    def get_api_first_empty(self) -> Pet | None:
        return self._client.request("get", "/first-empty", cast_to=Pet, has_body={"200": False, "201": True})
`,
  )
})

Deno.test('the range 2XX is a success status, after each exact one', () => {
  const things = generate(responses).artifacts['resources/things.py']

  assertStringIncludes(
    things,
    `    def get_api_range(self) -> Pet:
        return self._client.request("get", "/range", cast_to=Pet)
`,
  )

  assertStringIncludes(
    things,
    `    def get_api_range_empty(self) -> Pet | None:
        return self._client.request("get", "/range-empty", cast_to=Pet, has_body={"200": True, "2XX": False})
`,
  )

  assertStringIncludes(
    things,
    `    def get_api_empty_range(self) -> Pet | None:
        return self._client.request("get", "/empty-range", cast_to=Pet, has_body={"204": False, "2XX": True})
`,
  )
})

Deno.test('default is the success response only when the operation has no 2xx status', () => {
  const things = generate(responses).artifacts['resources/things.py']

  assertStringIncludes(
    things,
    `    def get_api_default(self) -> Pet:
        return self._client.request("get", "/default", cast_to=Pet)
`,
  )

  // Beside a 200, `default` is the response of an error: the method cannot return None.
  assertStringIncludes(
    things,
    `    def get_api_default_other(self) -> Pet:
        return self._client.request("get", "/default-other", cast_to=Pet)
`,
  )
})

Deno.test('a method whose success statuses all have a body, or all have none, does not say which has a body', () => {
  const things = generate(responses).artifacts['resources/things.py']

  assertStringIncludes(
    things,
    `    def create_api_created(self) -> Pet:
        return self._client.request("post", "/created", cast_to=Pet)
`,
  )

  assertStringIncludes(
    things,
    `    def delete_api_gone(self) -> None:
        return self._client.request("delete", "/gone", cast_to=None)
`,
  )

  // A schema that allows `null` gives `None` for a JSON `null`, not for an empty body.
  assertStringIncludes(
    things,
    `    def get_api_note(self) -> str | None:
        return self._client.request("get", "/note", cast_to=str | None)
`,
  )

  assertEquals(things.split('has_body=').length - 1, 10)
})

// `test/enum_sdk_check.py` calls these methods.
Deno.test('a parameter and an inline response write a boolean or integer enum, with the imports of its names', () => {
  const { artifacts, manifest } = generate(enums)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  assertStringIncludes(
    artifacts['resources/accounts.py'],
    `from __future__ import annotations

from typing import Literal

from .._models import ExactBool, ExactInt
from .._resource import AsyncAPIResource, SyncAPIResource
from ..types.account import Account


class AccountsResource(SyncAPIResource):
    def create_api_accounts_level(self, level: ExactInt[Literal[1, 2]], *, deleted: ExactBool[Literal[False]] | None = None, page: ExactInt[Literal[0, 1]] | None = None, x_dry_run: ExactBool[Literal[True]] | None = None, body: Account) -> Account:
        return self._client.request("post", "/accounts/{level}", path_params={"level": level}, query={"deleted": deleted, "page": page}, headers={"X-Dry-Run": x_dry_run}, body=body, cast_to=Account)

    def get_api_flags(self) -> ExactInt[Literal[0, 1, None]] | None:
        return self._client.request("get", "/flags", cast_to=ExactInt[Literal[0, 1, None]] | None)
`,
  )
})

// `test/names_sdk_check.py` calls this method.
Deno.test('a parameter named as its own Python name keeps it, and each other name avoids every name on the wire', () => {
  const { artifacts, manifest } = generate(names)

  assertEquals(JSON.stringify(manifest.results).includes('error'), false)

  // `user-id` is first in the document. Before, it took `user_id`, and the
  // query parameter `user_id` was `user_id_2`.
  //
  // Of the two parameters named `id`, the first keeps the name. The second
  // is `id_3`, because `id_2` is a name on the wire too. `body` is a name
  // that each method has, so it is `body_3`, beside the parameter `body_2`.
  //
  // The reference `Limit` is in the document two times, and so is the
  // query parameter `page`. Each is one parameter: two of one name would
  // not be valid Python, and a request has one value for each.
  assertStringIncludes(
    artifacts['resources/things.py'],
    `    def get_api_things_user_id(self, user_id_2: str, *, user_id: int | None = None, x_trace: str | None = None, id: str | None = None, id_2: str | None = None, body_3: str | None = None, body_2: str | None = None, limit: int | None = None, page: int | None = None, x_trace_2: str | None = None, id_3: str | None = None) -> Thing:
        return self._client.request("get", "/things/{user-id}", path_params={"user-id": user_id_2}, query={"user_id": user_id, "x_trace": x_trace, "id": id, "id_2": id_2, "body": body_3, "body_2": body_2, "limit": limit, "page": page}, headers={"X-Trace": x_trace_2, "id": id_3}, cast_to=Thing)
`,
  )
})
