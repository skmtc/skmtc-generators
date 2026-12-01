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
| The success response | The return type, and the type the response is parsed into |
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

## Changed in 0.4.0

**Copy `base-files/_models.py` of `@skmtc/gen-pydantic` into your project
again, and keep your own changes to it.** The generated code now imports
`OnlyBool` and `NotBool` from it. With the old file, each module that uses
one fails when it is imported
(`ImportError: cannot import name 'OnlyBool'`). Then run `skmtc generate`.
This change does not need a new copy of the other base files. An upgrade
from a version before 0.3.0 also needs each step of 0.3.0.

0.4.0 uses `@skmtc/gen-pydantic` 0.3.0, which keeps the values of a
boolean and an integer enum. `enum: [true]` was `bool` and is now
`Annotated[Literal[True], OnlyBool]`. `enum: [1, 2]` was `int` and is now
`Annotated[Literal[1, 2], NotBool]`. A boolean or integer `const` changes
in the same way. This applies to parameters, bodies and responses. The
README of `@skmtc/gen-pydantic` has each rule, and what the two checks
do. They keep the valid values of a union, in a body and in a response,
with one limit: see "Whole floats in a union". These changes can break
your code:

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
  union. Use the same order in each union that has the same members:
  Python can give a union the order of one that it made before. The
  README of `@skmtc/gen-pydantic` says when.
- **Errors.** In `APIResponseValidationError.errors`, a check gives an
  error of the type `only_bool` or `not_bool`. In a union, the place of
  the error has the name of the check and the enum, for example
  `function-before[_only_bool(), literal[False]]`. It was `bool`.
- **Names.** A model named `Annotated`, `NotBool` or `OnlyBool` gets a
  trailing underscore (`Annotated_`).
- **Parameters.** The parameters of a method have the same types. pydantic
  does not check them when the method is called: only a type checker
  does. A type checker refuses an `int` or a `bool` variable where the
  type is now a `Literal`.

## Changed in 0.2.0

0.2.0 uses `@skmtc/gen-pydantic` 0.2.0. Some inline classes have a new
name, and a document with two inline objects of one class name in one
resource now fails the run. With 0.1.1, the second object got the class
of the first, with its fields, and no error. The README of
`@skmtc/gen-pydantic` lists each changed name.
