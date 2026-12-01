# @skmtc/gen-typeddict

A [`TypedDict`](https://docs.python.org/3/library/typing.html#typing.TypedDict)
for each schema of an OpenAPI document. The output imports from `typing`
only: it needs no library. The output targets Python 3.12 or later.

```python
class OrderDict(TypedDict):
    """An order."""
    id: str
    status: OrderStatusDict
    shipTo: NotRequired[AddressDict]
    notes: NotRequired[str | None]


type OrderStatusDict = Literal["pending", "shipped", "delivered"]
```

A `TypedDict` adds nothing when the program runs. It tells an editor and
a type checker which keys a plain dict has: the value of `json.loads`,
or a dict that you write as a request body.

```python
order: OrderDict = {"id": "o_1", "status": "pending"}
```

Use `@skmtc/gen-pydantic` when you need the data checked when the
program runs.

## What it writes

| Schema | Python |
|---|---|
| An object with properties | `class NameDict(TypedDict)` |
| A property that is not required | `NotRequired[T]` |
| A value that can be `null` | `T \| None` |
| An inline object with properties | A `TypedDict` beside the definition that uses it, named from its place in the document (`OrderShipToDict`) |
| `additionalProperties` only | `dict[str, T]` |
| A string with `enum` | `Literal["a", "b"]` |
| `oneOf`, `anyOf` | `A \| B` |
| An array | `list[T]` |
| A schema with no type | `object` |
| Any schema that is not an object with properties | A `type` alias |

- A key keeps its name on the wire. `shipTo` stays `shipTo`: a
  `TypedDict` describes the JSON object itself, and it has no alias.
- A string with a format stays `str`. `json.loads` gives a string for a
  date.
- A model with a key that the class form cannot hold uses the functional
  form: `ReactionsDict = TypedDict("ReactionsDict", {"+1": int})`. Such a
  key is one that is not a Python name (`+1`, `first-name`), a keyword
  (`class`), or the name of a type (`list`, `str`, `object`).
- Each name ends with `Dict`. A project can then have a pydantic model
  of the same schema (`Order`), and one module can name both.
- Two models that refer to each other import each other below their
  definitions, so that Python can load either one first.
- One `TypedDict` serves a request and a response. A `readOnly` or
  `writeOnly` key is in one of the two only, so it is never required.

## Set up a project

1. Point `basePath` at the folder of your Python package. Models go to
   `typed_dicts/` in it.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Python
   reads the dot in `pet.generated.py` as a package.

## Limits

- `additionalProperties` beside properties gives the declared
  properties only. Python 3.12 has no form for typed extra keys in a
  `TypedDict`.
- An `allOf` that keeps a `$ref` stops the run with a message. Set
  `settings.parse.intersections` to `"merge"`.
- A union is its members. It has no discriminator form.
- A type alias gets the suffix too: `OrderStatusDict` is a `Literal`,
  not a dict.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.
