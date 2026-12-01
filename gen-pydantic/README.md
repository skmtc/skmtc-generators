# @skmtc/gen-pydantic

A [pydantic](https://docs.pydantic.dev) v2 model for each schema of an
OpenAPI document. The output targets Python 3.12 or later.

```python
class Order(BaseModel):
    """An order."""
    id: str
    """The id of the order."""
    status: OrderStatus

    ship_to: Address | None = Field(default=None, validation_alias="shipTo", serialization_alias="shipTo")


type OrderStatus = Literal["pending", "shipped", "delivered"]
```

## What it writes

| Schema | Python |
|---|---|
| An object with properties | A class that extends `BaseModel` |
| An inline object with properties | A class beside the definition that uses it, named from its place in the document (`OrderShipTo`) |
| `additionalProperties` only | `dict[str, T]` |
| `additionalProperties` beside properties | The class, with `__pydantic_extra__: dict[str, T]` |
| A string with `enum` | `Literal["a", "b"]` |
| A string with format `date-time`, `date` or `uuid` | `datetime`, `date`, `UUID` |
| `oneOf`, `anyOf` | `A \| B` |
| An array | `list[T]` |
| A schema with no type | `object` |
| Any schema that is not an object with properties | A `type` alias |

- A property that is not required, or that can be `null`, has the type
  `T | None`. Only a property that is not required has the default
  `None`.
- A property has a `snake_case` name. When that name differs from its key
  in the document, the key is the name on the wire in both directions
  (`validation_alias` and `serialization_alias`). Code that makes a model
  uses the Python name: `Order(ship_to=address)`. A type checker refuses
  the key there (`Order(shipTo=address)`), although pydantic accepts it
  when the code runs.
- Two models that refer to each other import each other below their
  definitions, so that Python can load either one first.
- One class serves a request and a response. A `readOnly` or `writeOnly`
  property is in one of the two only, so it is never required in the
  class.
- A name that Python or pydantic uses gets a trailing underscore, with
  the key as alias: a field named `date`, `object` or `schema`, and a
  model named `Field` or `BaseModel`. Two keys that give one name get a
  number (`field_1`, `field_1_2`).

## Set up a project

1. Point `basePath` at the folder of your Python package. Models go to
   `types/` in it.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Python
   reads the dot in `pet.generated.py` as a package.
3. Copy `base-files/_models.py` into the package. It defines the
   `BaseModel` that each generated model extends, and it is yours to
   change.

## Limits

- An `allOf` that keeps a `$ref` stops the run with a message. Set
  `settings.parse.intersections` to `"merge"`.
- Two inline objects whose places in the document give one class name
  stop the run, and the run writes no file: the keys `ship_to` and
  `shipTo` of one object both give `OrderShipTo`. So does an inline
  object with the name of a component that its file imports. The message
  names both schemas. Move one of them to `components.schemas` under a
  name of its own, in the document or with an overlay. Or clone the
  generator and change the name.
- A union does not use pydantic's `Field(discriminator=…)`. That form
  fails at import unless each member is a model with a `Literal`
  discriminator.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.
