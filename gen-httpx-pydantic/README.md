# @skmtc/gen-httpx-pydantic

A Python SDK for an OpenAPI document, on [httpx](https://www.python-httpx.org)
and [pydantic](https://docs.pydantic.dev) v2. Its shape follows
[openai-python](https://github.com/openai/openai-python): a client, a
class for each resource, and a typed method for each operation, each in a
blocking and an `asyncio` form. The output targets Python 3.12 or later.

```python
from petstore.client import Client

client = Client(base_url="https://api.example.com")

pets = client.pets.get_api_pets(limit=10)
pet = client.pets.get_api_pets_pet_id(7)
```

## What it writes

```python
class PetsResource(SyncAPIResource):
    """Everything about your pets."""

    def get_api_pets_pet_id(self, pet_id: int, *, verbose: bool | None = None) -> Pet:
        """Find a pet by its id."""
        return self._client.request("get", "/pets/{petId}", path_params={"petId": pet_id}, query={"verbose": verbose}, cast_to=Pet)
```

| Part of the document | Python |
|---|---|
| The first tag of an operation | A resource: `resources/pets.py` with `PetsResource` and `AsyncPetsResource` |
| An operation | A method in both classes, named from its method and path |
| A path parameter | A positional parameter |
| A query parameter, a header | A parameter passed by name |
| A request body | The parameter `body`, passed by name |
| The success responses | The return type, and the type the response is parsed into. See [Responses with no body](#responses-with-no-body) |
| Each resource | An accessor on `Client` and on `AsyncClient` in `client.py` |

Each type comes from `@skmtc/gen-pydantic`, which this generator
installs with it.

## Set up a project

1. Point `basePath` at the folder of your Python package.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Python
   reads the dot in `pets.generated.py` as a package.
3. Copy the files of `base-files/` into the package, with
   `base-files/_models.py` of `@skmtc/gen-pydantic`. They hold the HTTP
   layer and the base classes. This code is the same for every document,
   so the generator does not write it. Add authentication, retries and
   logging there.
4. Add an empty `__init__.py` to the package and to `types/` and
   `resources/`.

## Hosts and logins

```python
import httpx

from petstore.client import Client

http = httpx.Client(timeout=10)

store = Client(base_url="https://store.example.com/v1", headers={"Authorization": f"Bearer {store_token}"}, http_client=http)
depot = Client(base_url="https://depot.example.com", headers={"X-Api-Key": depot_key}, http_client=http)
```

Each client keeps its own `base_url`, headers and login, also when more
than one uses the same `http_client`. A client does not change your
`http_client`, and does not close it, also at the end of a `with` block.
Close it yourself. A client closes only an `httpx` client that it made.

- **`base_url`** is an absolute `http` or `https` URL with a host. It has
  no query and no fragment. If not, the constructor raises `ValueError`.
  The path of an operation is added to its end: with
  `https://store.example.com/v1`, `/pets` is
  `https://store.example.com/v1/pets`. A path that starts with `//` stays
  on the same host.
- **Headers.** The headers of a call win over the `headers` of the
  client, and those win over the headers of your `http_client`. Case
  makes no difference.
- **Login.** An `Authorization` header of the call or of the client is
  sent as it is, also when your `http_client` has `auth`. Without that
  header, the login is the user name and password in `base_url`. These
  win over the login of your `http_client`. With none of these, the
  login of your `http_client` applies. A client with an `Authorization`
  header and a login in `base_url` raises `ValueError`. A call with that
  header on a client with a login in `base_url` raises it too, and sends
  nothing.
- **What your `http_client` adds.** Its headers, `auth`, `params` and
  cookies go to each client that uses it, also when their hosts differ.
  Only the rules above replace them. Do not put the login of one API
  there when clients of other APIs use the same `http_client`.
- **Cookies.** Your `http_client` does not keep the cookies that an API
  sets, because `httpx` could send the session of one client with the
  requests of another one. An `httpx` client that the SDK client made
  keeps them. To do this, the SDK client sends each request with a
  shallow copy of your `http_client` (`copy.copy`), which uses the same
  connections. If your `http_client` is a subclass that sets an
  attribute while it sends, such as a new token, that value is lost. Keep
  such state in an `httpx.Auth` object, and give it as `auth`.
- **Redirects are not followed**, also with `follow_redirects=True` on
  your `http_client`. A redirect raises `APIStatusError`. When `httpx`
  follows a redirect to another host, it removes `Authorization` and
  `Cookie` only. It sends a header such as `X-Api-Key` to that host.
  Correct `base_url`, or change `_base_client.py` in your project.

## Errors

The base client in `base-files/_base_client.py` raises two errors:

| Error | When |
|---|---|
| `APIStatusError` | The API answers with a status that is not 2xx. This includes 1xx and 3xx |
| `APIResponseValidationError` | The API answers with a 2xx status, and the body does not match the document, is empty or cannot be decoded |

Each error has the `response`. When `httpx` cannot decode the body (a
`Content-Encoding` that is wrong), `response.content` and `response.text`
raise `httpx.ResponseNotRead`, and the status and the headers are there.
The text of the error does not have the
query of the request, because a query can hold an API key. For a redirect
with a `Location` that is not a valid URL, `httpx` raises its own
`RemoteProtocolError`, which has no response.

The client validates each response against the model of the document.
When an API does not follow its own document, the message names the
first place where they differ, and `errors` has each place. Correct the
document, or apply an overlay to it, then generate the client again.

## Responses with no body

A method returns `None` in place of a value only for a status that the
document gives no body (no `content`). The return type then has `| None`,
so a type checker makes you check the result:

```python
    def update_api_pets_pet_id(self, pet_id: int) -> Pet | None:
        return self._client.request("put", "/pets/{petId}", path_params={"petId": pet_id}, cast_to=Pet, has_body={"200": True, "204": False})
```

| The successes in the document | The method |
|---|---|
| Each one has a body | Returns the type of the lowest status. Any empty body is an error, also for a 204 |
| Some have a body | Returns `None` for a status with no body, and does not read its body. The type is the type of the lowest status that has a body, with `\| None`. Any other empty body is an error |
| None has a body, or there are no successes | Returns `None` for each 2xx status |

- A status such as `204` wins over `2XX`. `2XX` is each 2xx status that
  the document does not name.
- `default` is each 2xx status, but only when the operation has no 2xx
  status and no `2XX`. Beside one of them, `default` is the response of
  the errors. The OpenAPI specification lets `default` be each status
  that has no entry. Most documents use it for the errors. Skmtc's parser
  keeps it, and also reads it as a success only when there is no other
  one.
- A 2xx status that has no entry must have a body, when the method can
  return a value. The body must match the type.
- Success bodies of different types are not a union. Each one must match
  the type of the lowest status that has a body.
- A JSON `null` is a body. It is valid only when the type allows it.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another
  body or response (a multipart upload, a binary download) gets no
  method.
- Two parameters that give one Python name get a number (`id`, `id_2`).
  So does a parameter named as a part of the method (`body`, `list`).
- An inline body or response is a class in the module of its resource.
  `@skmtc/gen-pydantic` names it from its place in the document only.
  Two faults follow, and each one fails the run. The run then writes no
  file.
  - Two inline objects of one resource give one class name. Two tags
    that give one module (`APIKey` and `ApiKey`) with the paths
    `/a/{id}` and `/a/id` both give `AIdGetResponse200`. The message
    says `has two schemas for the class 'AIdGetResponse200'` and names
    the file and the place of each schema.
  - An inline object has the name of a model that the resource imports:
    the response component `schema` gives `ResponseSchema`, beside a
    model named `ResponseSchema`. The message says `binds the name
    'ResponseSchema' twice` and names the file and the module of the
    import.

  To fix either one, move the inline object to `components.schemas`
  under a name of its own, in the document or with an overlay. Or clone
  `@skmtc/gen-pydantic`, which makes the class (`InlineModel` in
  `src/PydanticObject.ts`), and change `toInlineModelName` in its
  `src/base.ts`.
- A tag named `request` or `close` gives the accessor `request_` or
  `close_`: the base client has those two members.
- A method name comes from the method and the path
  (`get_api_pets_pet_id`). Clone the generator and change `toMethodName`
  in `src/base.ts` to use other names.

## Changed in 0.3.0

**Copy `base-files/` into your project again: until then, the project
keeps the fault that sends a wrong login, also after a new
`skmtc generate`.** The fault is in `_base_client.py`, which is your
copy. With it, two clients on one `http_client` use the host and the
login of the client that was made last. If you changed your copy, apply
your changes to the new file. Then run `skmtc generate`.

Do both steps:

| Project | What happens |
|---|---|
| Old `_base_client.py`, new output | Most methods work as before, with the fault. A method that can return a value or `None` raises `TypeError` (`unexpected keyword argument 'has_body'`) and sends nothing. pyright shows `No parameter named "has_body"` for it |
| New `_base_client.py`, old output | The fault is fixed. A method whose lowest status has a body, and that has another status with none, raises `APIResponseValidationError` for the status with none |

These changes can break your code:

- **Redirects.** A redirect is not followed. It and each other status
  that is not 2xx raise `APIStatusError`. With 0.2.0, a 3xx or a 1xx
  could return `None`.
- **Empty bodies.** An empty body is an error, unless the document gives
  that status no body. With 0.2.0, each empty body was `None`. Some
  return types now have `| None`. When the lowest status has no body and
  a higher one has, the method now returns that body. When that body is
  not JSON, or has no schema, the operation now gets no method.
- **Undecodable bodies.** A body that is not UTF-8, or that `httpx` cannot
  decode, raises `APIResponseValidationError`. With 0.2.0, these were
  `UnicodeDecodeError` and `httpx.DecodingError`.
- **`close`.** `close` and the end of a `with` block do not close your
  `http_client`. Close it yourself.
- **`base_url`.** A relative URL, another scheme, a query or a fragment
  raises `ValueError`. The path of an operation that starts with `//`
  now keeps each part of that path.
- **`auth`.** `auth` on your `http_client` does not replace an
  `Authorization` header. A login in `base_url` wins over that `auth`.
  That login together with an `Authorization` header raises `ValueError`.
- **Your `http_client`.** It does not get the `base_url` and the
  `headers` of the client, and does not keep the cookies that an API
  sets. The client calls the `stream` method of a copy, and not
  `request`. This is a change if your `http_client` is a subclass that
  overrides `request`, or that sets an attribute while it sends.
- **Error messages.** The text of an error has no query.

## Changed in 0.2.0

0.2.0 uses `@skmtc/gen-pydantic` 0.2.0. Some inline classes have a new
name, and a document with two inline objects of one class name in one
resource now fails the run. With 0.1.1, the second object got the class
of the first, with its fields, and no error. The README of
`@skmtc/gen-pydantic` lists each changed name.
