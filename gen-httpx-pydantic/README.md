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
| A request body | The parameter `body`, passed by name: the model, or a dict with the keys of the document |
| The success response | The return type, and the type the response is parsed into |
| Each resource | An accessor on `Client` and on `AsyncClient` in `client.py` |

Each type comes from `@skmtc/gen-pydantic`, which this generator
installs with it.

A body that is a model has two types, and a caller gives one of them:

```python
client.pets.create_api_pets(body=NewPet(name="Rex", owner_name="Ada"))
client.pets.create_api_pets(body={"name": "Rex", "ownerName": "Ada"})
```

The type of the dict is a `TypedDict` from `@skmtc/gen-typeddict`
(`NewPetDict`, in `typed_dicts/`), which this generator installs too. A
type checker then refuses a dict with a wrong key. The dict goes out as
it is: its keys are the keys of the document.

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

## Errors

The base client in `base-files/_base_client.py` raises two errors:

| Error | When |
|---|---|
| `APIStatusError` | The API answers with a 4xx or 5xx status |
| `APIResponseValidationError` | The API answers with a body that does not match the document |

The client validates each response against the model of the document.
When an API does not follow its own document, the message names the
first place where they differ, and `errors` has each place. Correct the
document, or apply an overlay to it, then generate the client again.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another
  body or response (a multipart upload, a binary download) gets no
  method.
- Only a body that is a model takes a dict too. A body that is a list
  of models has one type, `list[NewPet]`.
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

- The `body` of a method takes the model or a dict: `body: NewPet |
  NewPetDict`. Code that calls a method with a model does not change.
- The generator now uses `@skmtc/gen-typeddict`, which writes
  `typed_dicts/`. A project that has 0.2.0 must add
  `@skmtc/gen-typeddict` to its stack. Without it, the run fails and
  names the generator that is not in the stack.

## Changed in 0.2.0

0.2.0 uses `@skmtc/gen-pydantic` 0.2.0. Some inline classes have a new
name, and a document with two inline objects of one class name in one
resource now fails the run. With 0.1.1, the second object got the class
of the first, with its fields, and no error. The README of
`@skmtc/gen-pydantic` lists each changed name.
