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
- pyright refuses the method of an inline response that is a boolean or
  an integer enum, or a union with one, and that can be `null`. The method
  passes the type as a value:

  ```python
  cast_to=Annotated[Literal[0], NotBool] | None
  ```

  pyright says `Operator "|" not supported for types "Annotated" and
  "None"`. Python runs the call and checks the response.
  To prevent the error, move the response schema to `components.schemas`
  and use a `$ref`, in the document or with an overlay: `cast_to` is then
  the name of the type (`MaybeZero | None`).
  [#212](https://github.com/skmtc/skmtc-generators/issues/212) is about
  it.

## Changed in 0.4.0

**Copy `base-files/_models.py` of `@skmtc/gen-pydantic` into your project
again, and keep your own changes to it.** The generated code now imports
`OnlyBool` and `NotBool` from it. With the old file, each module that uses
one fails when it is imported
(`ImportError: cannot import name 'OnlyBool'`).

| From | Copy again, then run `skmtc generate` with 0.4.0, in one change |
|---|---|
| 0.3.0 | `_models.py` of `@skmtc/gen-pydantic` |
| 0.2.0 or earlier | `_models.py` of `@skmtc/gen-pydantic`, and `_base_client.py` of this package. Read "Changed in 0.3.0" too: it says which logins to replace |

0.4.0 uses `@skmtc/gen-pydantic` 0.3.0, which keeps the values of a
boolean and an integer enum. `enum: [true]` was `bool` and is now
`Annotated[Literal[True], OnlyBool]`. `enum: [1, 2]` was `int` and is now
`Annotated[Literal[1, 2], NotBool]`. A boolean or integer `const` changes
in the same way. This applies to parameters, bodies and responses. The
README of `@skmtc/gen-pydantic` has each rule, and what the two checks
do. They keep the valid values of a union, in a body and in a response,
with three limits: see "Whole floats in a union", "The order of a union"
and "An integer that only a number allows". These changes can break your
code:

- **New values.** Outside a union, a value that the API adds later, and
  that the document does not name, now fails the response with
  `APIResponseValidationError`, as it does for a string enum. Add the
  value to the document, or apply an overlay to it, then generate the
  client again.
- **Text.** pydantic read `"1"` as an `int` and `"true"` as a `bool`.
  Outside a union, an enum now refuses them.
- **Numbers and booleans.** pydantic read `1` as a `bool` and `true` as
  an `int`. Outside a union, a boolean enum now refuses `1`, and an
  integer enum refuses `true`. `1.0` still gives `1` for an integer enum.
- **Where it fails.** A response with a refused value raises
  `APIResponseValidationError`. A body model raises pydantic's
  `ValidationError` when your code makes it, and nothing is sent.
- **Unions.** When the enum refuses a value that the document does not
  allow, another member can take it or convert it, with no error. With
  `oneOf` of `[false]` and an integer, a body model made with `True`
  sends `1`, and a response of `true` gives `1`. A response of a union of
  models can be another class than before. The README of
  `@skmtc/gen-pydantic` has more examples.
- **Whole floats in a union.** A valid whole float (`1.0`, not `1`) can
  change, in a body and in a response, when a union has these members in
  this order: an integer enum, then a boolean, a `date-time` or a `date`,
  then an integer with no enum. Other members can be between them. The
  same happens in a union of models that have these types in one field.
  If the enum does not have the float, the member before the integer can
  take it:

  | Union | Value | Sent and read as |
  |---|---|---|
  | `[0]`, a boolean and an integer | `1.0` | `true` |
  | `[0]`, a `date-time` and an integer | `1700000000.0` | `"2023-11-14T22:13:20Z"`, a `datetime` |
  | `[0]`, a `date` and an integer | `86400.0` | `"1970-01-02"`, a `date` |

  An integer without `.0` does not change. To keep the number, put the
  integer with no enum before the boolean, the `date-time` or the `date`,
  in the document or with an overlay. Do the same for the models of a
  union. This advice needs one order for the same members: see "The
  order of a union".
- **The order of a union.** Python 3.12 and 3.13 keep the unions that
  they made, and see the same members in another order as equal. So a
  union can get the order of a union with the same members that was made
  before it. Python 3.14 does not do this. A body
  model with `start`, a `oneOf` of a `date`, an integer and `[false]`,
  then `end`, a `oneOf` of an integer, a `date` and `[false]`, sends
  `86400.0` in `end` as `"1970-01-02"`. Alone, `end` sends `86400`. Keep
  one order for the same members, in the document or with an overlay.
  With a string enum, 0.3.0 already did this.
  [#212](https://github.com/skmtc/skmtc-generators/issues/212) is about
  it.
- **An integer that only a number allows.** In a union of an integer
  enum and a `number`, in either order, an integer that is not in the
  enum is valid only as the `number`. So it becomes a `float`, as with
  each `number`, in a body and in a response. With `[1, 2]` and a
  `number`, `5` is sent and read as `5.0`, and `12345678901234567` as
  `1.2345678901234568e+16`: a large integer loses digits. This is new
  for this union: with 0.3.0, the enum was an `int`, and it kept each
  integer. To keep the integer, add a plain integer member to the union,
  in the document or with an overlay.
- **Errors.** In `APIResponseValidationError.errors`, a check gives an
  error of the type `only_bool` or `not_bool`. In a union, the place of
  the error has the name of the check and the enum, for example
  `function-before[_only_bool(), literal[False]]`. It was `bool`.
- **Names.** A model named `Annotated`, `NotBool` or `OnlyBool` gets a
  trailing underscore (`Annotated_`).
- **Parameters.** The parameters of a method have the same types, and so
  does a body that is not a model. pydantic does not check them when the
  method is called: only a type checker does. A type checker refuses an
  `int` or a `bool` variable where the type is now a `Literal`.
- **pyright and a response that can be `null`.** For an inline response
  that is a boolean or an integer enum, or a union with one, and that can
  be `null`, pyright now refuses the method with a `reportOperatorIssue`
  error. 0.3.0 wrote `int | None`, which pyright accepts. Use a `$ref` to
  a component: see "Limits".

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
name, and a document with two inline objects of one class name in one
resource now fails the run. With 0.1.1, the second object got the class
of the first, with its fields, and no error. The README of
`@skmtc/gen-pydantic` lists each changed name.
