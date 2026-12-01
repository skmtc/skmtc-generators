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
- The class name of an inline object comes from its place in the
  document only. Three faults follow, and each one fails the run. The run
  then writes no file.
  - Two inline objects of one file give one class name: the keys
    `ship_to` and `shipTo` of one object both give `OrderShipTo`. The
    message says `has two schemas for the class 'OrderShipTo'` and names
    the file and the place of each schema.
  - An inline object has the name of a model that its file imports:
    `Order.shipTo` beside a component named `OrderShipTo`. The message
    says `binds the name 'OrderShipTo' twice` and names the file and the
    module of the import.
  - An inline object has the name of the model of its own file: a key
    with no letter or number (`*`), or an alias `SpecialOrder` of
    `Special` with an inline `order`. The message says `Registered
    definition mismatch` and names the class and the file.

  To fix any of them, move the inline object to `components.schemas`
  under a name of its own, in the document or with an overlay. Or clone
  the generator and change `toInlineModelName` in `src/base.ts`.
- A union does not use pydantic's `Field(discriminator=…)`. That form
  fails at import unless each member is a model with a `Literal`
  discriminator.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.

## Changed in 0.2.0

0.2.0 fixes a fault of 0.1.1: two inline objects with one class name in
one file got one class, and the second had the fields of the first, with
no error. Such a document now fails the run (see "Limits").

The name of an inline class changes in these cases. Code that names
such a class must change with it.

| Inline object | 0.1.1 | 0.2.0 |
|---|---|---|
| Under a component of `responses`, `requestBodies`, `parameters` or `headers` that is named `schema`, `content`, `components` or `application/json` | The name of the component is left out: `Response` | `ResponseSchema` |
| Under such a component named `properties`, `paths` or `schemas` | The component name is left out and the next key is added: `ResponseContent`, `ParametersSchema` | `ResponseProperties`, `ParametersProperties` |
| Under such a component named `items`, `requestBody`, `responses` or `additionalProperties` | The name of the keyword: `ResponseItem` | `ResponseItems` |
| Under a key that has non-ASCII letters or numbers, and no ASCII letter or digit, such as `名前` or `１` | The key is left out: `Order`, `OrderItem` | The code points of the key: `OrderU540DU524D`, `OrderU540DU524DItem` |
| Named as `BaseModel`, `Field`, `Literal` or `UUID` | The run failed if the file also bound that name. If not, the name had no underscore (`UUID`) | A trailing underscore: `BaseModel_` |

Documents that gave correct output with 0.1.1 can fail: two inline
objects with one class name in one file, also when their shapes are the
same (`line` items and `lineItem`); a new name that another inline class
has (responses `schema` and `Schema`); a new name that an imported model
has (`ResponseSchema`, or `UUID_`).
