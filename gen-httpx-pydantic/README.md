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
| The first success response with a body | The return type, and the type the response is parsed into |
| A success response with no body, beside one with a body | `\| None` in the return type |
| Each resource | An accessor on `Client` and on `AsyncClient` in `client.py` |

Each type comes from `@skmtc/gen-pydantic`, which this generator
installs with it.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `get_api_cakes` and `create_api_orders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `resources/cakes.py`:

```python
    def get_api_cakes(
        self,
        *,
        flavor: Flavor | None = None,
        vegan: bool | None = None,
        tags: list[str] | None = None,
        limit: int | None = None,
        cursor: str | None = None,
        x_request_id: UUID | None = None,
    ) -> CakePage:
        """List the cakes."""
        return self._client.request(
            "get",
            "/cakes",
            query={
                "flavor": flavor,
                "vegan": vegan,
                "tags": tags,
                "limit": limit,
                "cursor": cursor,
            },
            headers={"X-Request-Id": x_request_id},
            cast_to=CakePage,
        )
```

From `resources/orders.py`:

```python
    def create_api_orders(self, *, body: NewOrder) -> Order:
        """Place an order."""
        return self._client.request("post", "/orders", body=body, cast_to=Order)
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-httpx-pydantic/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-httpx-pydantic)
shows what this generator writes for each OpenAPI edge case.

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

## Requests

A client has its own `base_url` and `headers`. Each request has an
absolute URL and its own headers.

```python
http = httpx.Client(proxy="http://proxy.example.com:8080", timeout=10.0)

eu = Client(base_url="https://eu.example.com/v1", headers={"Authorization": "Bearer eu"}, http_client=http)
us = Client(base_url="https://us.example.com/v1", headers={"Authorization": "Bearer us"}, http_client=http)
```

Give an `http_client` to set a proxy, a transport or a timeout. The
client uses it and does not change it or close it, also at the end of a
`with` block. Thus many clients can share one `httpx` client, each with
its own host and login. A client closes only an `httpx` client that it
made.

| Part of a request | Where it comes from |
|---|---|
| The URL | `base_url`, with the path of the operation added to its end. A path prefix (`/v1`) stays. The `base_url` of your `httpx` client is not used |
| A header | The call, then the client, then the default headers of your `httpx` client. A name is the same in any case |
| The login | See the table below |
| Cookies | Your `httpx` client, with the rules of httpx for domains |
| Query parameters | The call, and the default `params` of your `httpx` client |

`base_url` must be an absolute `http` or `https` URL with a host, with
no query, no fragment, no space and no backslash. If not, the client
raises `ValueError`, and the message does not show the URL. The check
for a space and a backslash is for a `str`. An `httpx.URL` is used as
httpx read it: check the text before you make one.

Each request goes through `stream` of your `httpx` client. A subclass
that adds a login must do it in `stream`, in `send`, in `auth` or in a
hook. An override of `request` or `get` is not called.

The login of a request is the first of these that applies:

| Login | Sent as |
|---|---|
| An `Authorization` header of the call | That header |
| An `Authorization` header of the client | That header |
| A user name and password in `base_url` | Basic authentication |
| `auth` of your `httpx` client | What that `auth` does |
| An `Authorization` default header of your `httpx` client | That header |

A client with an `Authorization` header and a user name or password in
`base_url` raises `ValueError`. So does a call with that header on a
client with a user name or password in `base_url`. The call sends
nothing.

What clients share when they share an `httpx` client:

- **Its default headers and default `params`.** Each client sends them,
  unless it replaces them. Do not put the login of one API there.
- **Its `auth`.** It applies to each client that has no login of its
  own.
- **Its cookies.** A cookie that one host sets goes to that host, also
  from another client. A cookie of a parent domain goes to each host of
  that domain. For separate cookie logins, give each client its own
  `httpx` client.

The client does not follow a redirect, also when your `httpx` client
has `follow_redirects=True`. When httpx follows a redirect to another
host, it removes `Authorization` and sends each other header, such as
`X-Api-Key`, to that host. A redirect is an `APIStatusError`, and its
`response` has the `Location` header. To follow redirects, change
`follow_redirects` in your copy of `_base_client.py`.

httpx uses that setting for each request that an `auth` of your `httpx`
client sends too. An `auth` that gets a token from a URL that redirects
gets the redirect as its answer.

## Responses

A method returns a value only for a 2xx status.

| Answer | Result |
|---|---|
| A status that is not 2xx: 1xx, 3xx, 4xx or 5xx | `APIStatusError` |
| A 2xx status that the document gives no body | `None`. A body that the answer has all the same is not used |
| Any other 2xx status with a body that matches the document | The value |
| Any other 2xx status with an empty body, or a body that cannot be decoded, is not JSON or does not match the document | `APIResponseValidationError` |

A JSON `null` is a body. It is valid only when the schema allows `null`.

The success responses of an operation are each `2xx` status and the
range `2XX`. An exact status wins over the range. `default` is the
success response only when the operation has no `2xx` status and no
`2XX`. Beside one of them, `default` is the response of an error.

- A method can return `None` only when one success response has no
  body. Its return type then has `| None`, so a type checker sees it:
  an operation with a 200 and a 204 gives `-> Pet | None`.
- A method whose success responses all have no body returns `None` for
  each 2xx status. So does the method of an operation with no success
  response in the document, such as one with a 404 only.
- A 2xx status that the document does not name is read as one with a
  body. A 204 that the document does not name is thus an error in a
  method that returns a value.
- When the success responses have bodies of different types, the type
  is that of the lowest status with a body. A body of another type is
  an `APIResponseValidationError` when it does not match that type. It
  can match: a model whose fields are all optional takes any JSON
  object. The result then has the wrong type, with no error.

## Errors

The base client in `base-files/_base_client.py` raises two errors. Each
has the `response` and its `status_code`.

| Error | When |
|---|---|
| `APIStatusError` | The API answers with a status that is not 2xx. This includes a redirect |
| `APIResponseValidationError` | The API answers with a 2xx status, and the body is empty when the document gives it one, or does not match the document |

The client validates each response against the model of the document.
When an API does not follow its own document, the message names the
first place where they differ, and `errors` has each place. Correct the
document, or apply an overlay to it, then generate the client again.

A message does not show a user name or password of the URL.

When httpx cannot decode the body of an answer (a wrong
`Content-Encoding`), the error has the status and the headers of the
`response`, and the body cannot be read from it: `response.content`,
`response.text` and `response.json()` raise `httpx.ResponseNotRead`.
This is true for both errors.

An error before the client has a response is not one of these two. It
goes to your code as it is: a connection error or a timeout of httpx,
an error that a hook, an `auth` or a subclass of your `httpx` client
raises, and an error of httpx for a body that one of them reads and
cannot decode. The client reads the body of each answer, also one that
it does not use. A connection error or a timeout during that read goes
to your code as it is too, for any status.

The client also raises `ValueError` before it sends anything, for a
`base_url` or a login that it refuses, and for a path parameter that is
empty, `.` or `..`. A `base_url` that is not a `str` or an `httpx.URL`,
such as `None`, raises `TypeError`.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and each success response are JSON with a schema, or
  absent. An operation with another body or success response (a
  multipart upload, a binary download, JSON with no schema) gets no
  method.
- Two parameters that give one Python name get a number (`id`, `id_2`).
  So does a parameter named as a part of the method (`body`, `list`). A
  parameter whose name on the wire is its own Python name keeps it,
  wherever it is in the document, and each other name avoids every name
  on the wire: the path parameter `user-id` and the query parameter
  `user_id` give `user_id_2` and `user_id`. Of two parameters with one
  name on the wire, the first one in the order path, query, header
  keeps it.
- An operation has one parameter for each place and name. When a
  document names one two times, such as one `$ref` two times, the
  second is left out.
- A response key that the document does not name, and that is the
  Python name of a field with another key (`ship_to` beside the
  documented `shipTo`), fills that field. pydantic reads a field by its
  key and by its name, so that code can make a model with Python names.
  When the value does not match the type of that field, the response is
  an `APIResponseValidationError`.
- An inline object, enum or union of a body, a response or a parameter
  is a model of `@skmtc/gen-pydantic` in `types/`, with a module of its
  own. The
  parser makes it a component and names it from its place in the
  document: the response of `GET /store/inventory` is
  `GetApiStoreInventoryResponse`, and the parameter `page` of
  `POST /accounts/{level}` is `CreateApiAccountsLevelPageParam`. When two
  places give one name, the second gets a number
  (`GetApiAIdResponse2`).
- A multipart body gets no method, but its model is in `types/`.
- A tag named `request` or `close` gives the accessor `request_` or
  `close_`: the base client has those two members.
- Two tags that give one class (`OAuth2` and `OAuth 2` both give
  `OAuth2Resource`) share one resource. Its accessor and its module have
  the name of the first one that the run generates (`o_auth2`).
- A method name comes from the method and the path
  (`get_api_pets_pet_id`). Clone the generator and change `toMethodName`
  in `src/base.ts` to use other names.

## Changed in 0.5.0

0.5.0 uses `@skmtc/gen-pydantic` 0.4.0, which fixes a fault: the name of
one field could be the key of another field of its class, and a
response value then went to two fields, or to a field of another type.
Its README has the cases.

What can break:

- **The names of fields change in a class that had this fault.** With
  the properties `@id` and `id` in that order, `id` was the field of
  `@id`, and it is now the field of `id`. The README of
  `@skmtc/gen-pydantic` has a table of the kinds.
- **The names of parameters change in a method where a Python name was
  the name on the wire of another parameter.** A call that passes these
  by name now sends other values, so check each such call.

  | Parameters, in the order path, query, header | 0.4.0 | 0.5.0 |
  |---|---|---|
  | `user-id`, `user_id` | `user_id` (for `user-id`), `user_id_2` | `user_id_2` (for `user-id`), `user_id` |
  | `user-id`, `userId`, `user_id_2` | `user_id`, `user_id_2` (for `userId`), `user_id_2_2` | `user_id`, `user_id_3` (for `userId`), `user_id_2` |
  | `body`, `body_2` | `body_2` (for `body`), `body_2_2` | `body_3` (for `body`), `body_2` |
- **A parameter that the document names two times, with one place and
  one name, is one parameter.** Before, two query parameters `limit`
  gave `limit` and `limit_2`, and the request sent only the second
  value.

The files of `base-files/` do not change.

## Changed in 0.4.0

**Copy `base-files/_models.py` of `@skmtc/gen-pydantic` into your
package again, and keep your own changes to it.** 0.4.0 uses
`@skmtc/gen-pydantic` 0.3.0, and the new output imports `ExactBool` and
`ExactInt` from that file. With the old file, each module with a boolean
or integer enum fails when it is imported:
`ImportError: cannot import name 'ExactBool'`.

A boolean enum with one value and an integer enum now keep their
values: `ExactBool[Literal[True]]`, `ExactInt[Literal[1, 2]]`. The
README of `@skmtc/gen-pydantic` has the rules. What can break:

| Before | Now |
|---|---|
| A response with a value outside such an enum passed | `APIResponseValidationError`. This includes a value that the API adds later and that the document does not name, as for a string enum. Add the value to the document, or with an overlay, and generate again |
| A parameter or a field was `bool` or `int` | The `Literal` of its enum. A type checker refuses a call with another value |
| A response with `1` for a boolean enum, `true` for an integer enum, or text such as `"1"`, passed | `APIResponseValidationError` |

**In a union, some values that the document allows now get another
type**, in a response and in a model that you make for a body:

- An integer enum beside a number (`oneOf` of `enum: [0, 1]` and
  `number`): an integer outside the enum is valid only as the number, so
  `5` gives `5.0`, and `12345678901234567` gives `12345678901234568`.
  To keep such integers, add a plain integer to the union, in the
  document or with an overlay.
- A whole float written with `.0`, with a `date-time`, a `date` or a
  boolean after an integer enum and a plain integer after that: that
  member takes it, so `1700000000.0` gives a date and time. Put the
  plain integer before that member.

"Changed in 0.3.0" in the README of `@skmtc/gen-pydantic` has each
case. A `const` of OpenAPI 3.1 on a boolean or an integer changes in the
same way as an enum of one value.

pydantic checks a model when it is made, and a response. It does not
check an argument when a method is called: a value outside the enum of
a path parameter, a query parameter, a header, or a body that is not a
model, is sent as it is. A type checker reports it.

## Changed in 0.3.0

**Copy `base-files/_base_client.py` into your package again, and run
`skmtc generate` with 0.3.0. Do both in one change. Until you copy the
file, your project keeps the faults below, also after a new
`skmtc generate`.** The faults are in that file, and the generator does
not write it.

If you changed your copy of the file, for a login, retries or logging,
keep those changes and add them to the new file. The copy replaces them.

With the file of 0.2.0 or earlier:

- **Clients that share an `httpx` client use each other's host and
  login.** Each client sends its requests to the `base_url` of the
  client that was made last, with the headers of all of them. For one
  header name, the last value wins. If your project made two clients
  with one `http_client`, a login of one API can have gone to the host
  of the other. Replace each such login: an `Authorization` header, an
  API key header, and a user name and password in `base_url`. When one
  client closes, the `httpx` client of the others closes too.
- A redirect, and an empty body where the document gives one, return
  `None` with no error.
- A body that is not UTF-8 raises `UnicodeDecodeError`.

With the old file and the new output, the faults stay. A method whose
return type has a new `| None` raises `TypeError` when it is called,
because the old `request` does not take `has_body`. A type checker
reports that call.

With the new file and the old output, a method of an operation with a
200 and a 204 raises `APIResponseValidationError` for the 204, after
the API did the work. The old method does not say that the 204 has no
body. Do not send such a request again because of that error.

What can break when you copy the new file:

| Before | Now |
|---|---|
| A redirect returned `None`, or the client followed it when your `httpx` client had `follow_redirects=True` | `APIStatusError`. The client follows no redirect |
| An empty body returned `None` from each method | `None` only for a status that the document gives no body. If not, `APIResponseValidationError` |
| An operation with a 200 and a 204 was typed `-> Pet` | `-> Pet \| None`. Code that uses the result must check for `None` |
| An operation whose lowest success status has no body returned `None`, also when a higher one has a body (a 200 with none and a 201 with a `Pet`) | `-> Pet \| None`: the type of the lowest success status with a body |
| A subclass of `httpx.Client` that overrides `request` added its headers | The client calls `stream`, so that override is not called. Override `stream` or `send`, or use `auth` or a hook |
| An `auth` of your `httpx` client followed a redirect of its own request, when the `httpx` client had `follow_redirects=True` | It gets the redirect as its answer |
| An operation with a success response that is not JSON, or is JSON with no schema, got a method, when its lowest success status had no body or JSON with a schema. The method returned `None` or an error for the other body | The operation gets no method |
| With `parse.danglingRefs: ["response"]`, only the lowest success response was resolved | Each success response is resolved. A `$ref` of one of them that names nothing fails the run |
| A client closed the `httpx` client that you gave | It stays open. Close it yourself |
| `base_url` and `headers` were written to your `httpx` client | Your `httpx` client is not changed. Code that reads them from it gets its own values |
| The client did not check `base_url`. One with a query (`https://api.example.com?x=1`) was taken | One that is not an absolute `http` or `https` URL, or has a query, a fragment, a space or a backslash, raises `ValueError` |
| `auth` of your `httpx` client replaced the `Authorization` header of the client | The header of the client or of the call is sent. `auth` applies when there is none |
| The `httpx` client sent a user name and password of `base_url`, unless it had `auth` | They are the login of that client, also when the `httpx` client has `auth`. Together with an `Authorization` header they raise `ValueError` |
| `APIStatusError` only for a 4xx or 5xx status | For each status that is not 2xx |

Cookies work as before: they belong to the `httpx` client.

## Changed in 0.2.0

0.2.0 uses `@skmtc/gen-pydantic` 0.2.0. Some inline classes have a new
name. With 0.1.1, the second of two inline objects with one class name got
the class of the first, with its fields, and no error. Now each object
gets a class of its own. The README of `@skmtc/gen-pydantic` lists each
changed name.
