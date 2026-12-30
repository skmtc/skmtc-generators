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
| An inline object, enum or union | A model in a module of its own. The parser makes it a component and names it from its place in the document: `Order.shipTo` gives `OrderPropertiesShipTo` in `order_properties_ship_to.py` |
| `additionalProperties` only | `dict[str, T]` |
| `additionalProperties` beside properties | The class, with `__pydantic_extra__: dict[str, T]` |
| A string with `enum` | `Literal["a", "b"]` |
| A boolean with an `enum` of one value | `ExactBool[Literal[True]]` |
| An integer with `enum` | `ExactInt[Literal[1, 2]]` |
| A string with format `date-time`, `date` or `uuid` | `datetime`, `date`, `UUID` |
| `oneOf`, `anyOf` | `A \| B` |
| An array | `list[T]` |
| A schema with no type | `object` |
| Any schema that is not an object with properties | A `type` alias |

- `additionalProperties: true` and `additionalProperties: {}` mean the
  same and give the same output: `T` is `object`.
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
  model named `Field`, `BaseModel`, `ExactBool` or `ExactInt`. Two keys
  that give one name get a number (`field_1`, `field_1_2`).
- The name of a field is never the key of another field of its class. A
  key that is its own Python name (`id`, `user_id`) keeps it, wherever
  it is in the document: `@id` and `id` give `id_2` and `id`, in either
  order. pydantic fills a field from its key and from its name, so a
  name that is the key of another field would take that field's value.
- For the same reason, a key that the document does not name, and that
  is the Python name of a field with another key (`ship_to` beside the
  documented `shipTo`), fills that field.

### Enums of booleans and integers

```python
class Gone(BaseModel):
    id: str

    deleted: ExactBool[Literal[True]]

    reason: ExactInt[Literal[1, 2]] | None = None
```

`ExactBool` and `ExactInt` are in `base-files/_models.py`. A type checker
reads each one as the `Literal` in it, so it refuses `deleted=False` and
`reason=3`. When the program runs, pydantic refuses each value that is
not in the enum.

Python sees `True`, `1` and `1.0` as equal, and pydantic takes one for
another in a plain `Literal`. In a union such as
`float | Literal[False]`, a valid `0` would become `False`. The two names
add a check of the type of the value:

| | Takes | Refuses |
|---|---|---|
| `ExactBool[Literal[True]]` | `True` | `False`, `1`, `1.0`, `"true"` |
| `ExactInt[Literal[1, 2]]` | `1`, `2`, and `1.0` as `1` | `3`, `True`, `"1"` |

JSON has one number for `1` and `1.0`, so a whole float is the integer.

These enums stay a plain type:

| Schema | Python | Why |
|---|---|---|
| A boolean with `true` and `false` | `bool` | The enum limits nothing |
| An integer with a value outside the safe range (`2 ** 53` or more, or `-(2 ** 53)` or less) | `int` | The parser can have rounded the value, so a `Literal` could hold a wrong one |
| An `enum` with `null` only | `bool \| None`, `int \| None` | It names no boolean and no integer |
| A number with `enum` | `float` | Python has no `Literal` of a float |
| An empty `enum` | `bool`, `int` or `str` | It has no value to write |
| An `enum` that the parser removes | The type with no enum | A value has the wrong type. The parser reports `INVALID_ENUM` |

- A `null` in the list is a member: `ExactBool[Literal[True, None]] | None`.
- A `const` of OpenAPI 3.1 is an enum of one value:
  `{type: integer, const: 1}` gives `ExactInt[Literal[1]]`.
- An `enum` with no `type` is a boolean enum when the parser reads a
  boolean from its `default` or `example`.
- In a union, a boolean and an integer stay apart, with the members in
  any order: with `ExactBool[Literal[False]] | int`, `0` stays `0` and
  `False` stays `False`.
- A value that the document does not allow can still pass in a union,
  when another member takes it: `True` with
  `ExactBool[Literal[False]] | int` gives `1`.
- An integer enum in a union with a number, such as
  `ExactInt[Literal[0, 1]] | float`:
  - An integer that is not in the enum is valid only as the number. `5`
    gives `5.0`, and a large integer loses digits, as in each `float`:
    `12345678901234567` gives `12345678901234568`. To keep such
    integers, add a plain integer to the union, in the document or with
    an overlay.
  - A whole float that is in the enum gives the integer: `1.0` gives
    `1`. With the number first (`float | ExactInt[…]`), it stays `1.0`.
  - A list, a map or a model follows its items: with
    `list[ExactInt[Literal[0, 1]]] | list[float]`, `[1, 5]` gives
    `[1.0, 5.0]`.
- `model_json_schema()` writes each of these enums in `$defs`, with its
  values (`{"const": true, "type": "boolean"}`), and the field refers to
  it.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output, formatted with `ruff` and its default
options. For the same text in your project, put
`"format": [{ "formatter": "ruff" }]` in the `settings` of
`skmtc.config.json`. Without it, Skmtc does not format the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`types/cake.py`:

```python
from __future__ import annotations

from datetime import datetime
from pydantic import Field
from uuid import UUID

from .._models import BaseModel
from .cake_properties_nutrition import CakePropertiesNutrition
from .decoration import Decoration
from .flavor import Flavor
from .money import Money


class Cake(BaseModel):
    """A cake that the shop sells."""

    id: UUID | None = None

    name: str

    sku: str | None = None
    """The stock number of the cake."""
    flavor: Flavor

    price: Money

    layers: int

    vegan: bool | None = None

    rating: float | None = None

    tags: list[str] | None = None

    decoration: Decoration | None = None

    nutrition: CakePropertiesNutrition | None = None

    recipe_notes: str | None = Field(
        default=None, validation_alias="recipeNotes", serialization_alias="recipeNotes"
    )
    """Notes for the bakers. The shop does not send them back."""
    shape: str | None = None
    """Use `tags`."""
    retired_at: datetime | None = Field(
        default=None, validation_alias="retiredAt", serialization_alias="retiredAt"
    )

    created_at: datetime | None = Field(
        default=None, validation_alias="createdAt", serialization_alias="createdAt"
    )
```

`types/order.py`:

```python
from __future__ import annotations

from datetime import datetime
from pydantic import Field
from uuid import UUID

from .._models import BaseModel
from .customer import Customer
from .money import Money
from .order_item import OrderItem
from .order_properties_delivery import OrderPropertiesDelivery
from .order_status import OrderStatus
from .priority import Priority


class Order(BaseModel):
    """An order that the shop took."""

    id: UUID | None = None

    customer: Customer

    items: list[OrderItem]

    status: OrderStatus

    priority: Priority | None = None

    total: Money

    delivery: OrderPropertiesDelivery

    gift_wrap: bool | None = Field(
        default=None, validation_alias="giftWrap", serialization_alias="giftWrap"
    )

    notes: str | None = None

    placed_at: datetime = Field(
        validation_alias="placedAt", serialization_alias="placedAt"
    )
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-pydantic/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-pydantic)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your Python package. Models go to
   `types/` in it.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Python
   reads the dot in `pet.generated.py` as a package.
3. Copy `base-files/_models.py` into the package. It defines the
   `BaseModel` that each generated model extends, and `ExactBool` and
   `ExactInt`. It is yours to change.

## Limits

- An `allOf` that keeps a `$ref` stops the run with a message. Set
  `settings.parse.intersections` to `"merge"`.
- Python cannot write a class where a type is written. An object with
  properties in that position stops the run with a message. The parser
  makes each object of the document a component, so only an object that
  another generator builds can get there.
- Some keys give a name with a hash in it: the key `名前` of `Order`
  gives `OrderProperties1cadmz3`. To get a better name, move the
  schema to `components.schemas` under a name of its own, in the document
  or with an overlay.
- A union does not use pydantic's `Field(discriminator=…)`. That form
  fails at import unless each member is a model with a `Literal`
  discriminator.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.

## Changed in 0.4.0

0.4.0 fixes a fault: the name of one field could be the key of another
field of its class. A value then went to two fields, or to a field of
another type.

| Properties, in this order | Input | Before | Now |
|---|---|---|---|
| `@id`, `id` | `{"id": "7"}` | Both fields got `"7"`, and the model wrote `{"@id": "7", "id": "7"}` | Only `id` |
| `userId` (a string), `user_id` (an integer) | `{"user_id": 5}`, which is valid | `ValidationError` | `user_id` is `5` |

**The names of fields change in a class that had this fault**, and only
there. Code that names such a field must change with it.

| Properties, in this order | 0.3.0 | 0.4.0 |
|---|---|---|
| `@id`, `id` | `id` (for `@id`), `id_2` (for `id`) | `id_2` (for `@id`), `id` |
| `userId`, `user_id` | `user_id` (for `userId`), `user_id_2` | `user_id_2` (for `userId`), `user_id` |
| `date`, `date_` | `date_` (for `date`), `date__2` | `date__2` (for `date`), `date_` |
| `id`, `@id`, `id_2` | `id`, `id_2` (for `@id`), `id_2_2` (for `id_2`) | `id`, `id_3` (for `@id`), `id_2` |
| `+1`, `-1`, `field_1_2` | `field_1`, `field_1_2` (for `-1`), `field_1_2_2` | `field_1`, `field_1_3` (for `-1`), `field_1_2` |

The last two rows are a second kind: the number that a field got was the
key of another field. In the first three rows, the names were correct
with the two properties in the other order, and they stay. A class
where no name was the key of another field keeps each name. The file
`base-files/_models.py` does not change.

## Changed in 0.3.0

**Copy `base-files/_models.py` into your package again, and keep your
own changes to it.** The new output imports `ExactBool` and `ExactInt`
from it. With the old file, each module with a boolean or integer enum
fails when it is imported: `ImportError: cannot import name 'ExactBool'`.

A boolean enum with one value and an integer enum now keep their values
(see "Enums of booleans and integers"). Before, they were `bool` and
`int`, and each boolean or integer passed. What can break:

| Before | Now |
|---|---|
| `deleted: bool` for `enum: [true]`, `level: int` for `enum: [1, 2]` | `ExactBool[Literal[True]]`, `ExactInt[Literal[1, 2]]`. A type checker refuses code that gives another value |
| A value outside the enum passed: `False`, `99` | pydantic refuses it |
| A value that the API adds later, and that the document does not name, passed | It fails, as it does for a string enum. Add the value to the document, or with an overlay, and generate again |
| In lax mode, pydantic made `"1"` an `int` and `"true"` a `bool` | For such an enum, text is refused |
| `1` passed as `True`, and `True` as `1` | Refused: a boolean enum takes only a boolean, and an integer enum takes no boolean |

**In a union, some values that the document allows now get another
type.** Before, an integer enum was `int`, and it took each integer and
each whole float. Now a value outside the enum goes to the next member
that takes it:

- With a number, an integer outside the enum becomes a float: `5` gives
  `5.0`, and `12345678901234567` gives `12345678901234568`. A whole
  float in the enum becomes the integer: `1.0` gives `1`. See "Enums of
  booleans and integers" for the rule and for what keeps the integers.
- A whole float written with `.0`, with a `datetime`, a `date` or a
  `bool` after the enum and a plain integer after that: that member
  takes it. `ExactInt[Literal[0]] | datetime | int` gives a date and
  time for `1700000000.0`, and `ExactInt[Literal[5]] | bool | int`
  gives `True` for `1.0`. An integer with no `.0` does not change. Put
  the plain integer before that member, in the document or with an
  overlay.

- More generally, a whole float written with `.0` (`0.0`, `1.0`) can
  get another type than before in each union with one of these enums. A
  boolean enum no longer takes it, and an integer enum takes it only
  when it is in the enum. Examples, each with the value before and now:
  - `ExactBool[Literal[False]] | int`: `0.0` was `False`, and is `0`.
  - `date | ExactInt[Literal[0, 1]]`: `0.0` was a date, and is `0`.
  - `ExactBool[Literal[False]] | date | int`: `0.0` was `False`, and is
    a date.
  - An integer enum beside a schema with no type (`object`): `1.0` was
    `1.0`, and is `1`, in both orders.
  - Two models that differ in such a field: `{"v": 1.0}` can now be the
    model with the enum.

  A value with no `.0` changes only in the case of a number, above. If
  your API writes whole numbers with `.0`, check the unions that have
  one of these enums.

A `const` of OpenAPI 3.1 on a boolean or an integer changes in the same
way, because the parser reads it as an enum of one value.

A model named `ExactBool` or `ExactInt` is now `ExactBool_` or
`ExactInt_`, as for `BaseModel` and `Field`: each module that uses such
an enum imports those two names.

Two more changes for such an enum:

- In strict mode, a whole float in an integer enum passes: `1.0` gives
  `1`. Before, strict mode refused a float for `int`.
- `model_json_schema()` puts the enum in `$defs`, and the field has no
  `title`.

## Changed in 0.2.0

0.2.0 fixes a fault of 0.1.1: two inline objects with one class name in
one file got one class, and the second had the fields of the first, with
no error. Now each object gets a class of its own.

The name of an inline class changes in these cases. Code that names
such a class must change with it.

| Inline object | 0.1.1 | 0.2.0 |
|---|---|---|
| Under a component of `responses`, `requestBodies`, `parameters` or `headers` that is named `schema`, `content`, `components` or `application/json` | The name of the component is left out: `Response` | `ResponseSchema` |
| Under such a component named `properties`, `paths` or `schemas` | The component name is left out and the next key is added: `ResponseContent`, `ParametersSchema` | `ResponseProperties`, `ParametersProperties` |
| Under such a component named `items`, `requestBody`, `responses` or `additionalProperties` | The name of the keyword: `ResponseItem` | `ResponseItems` |
| Under a key that has non-ASCII letters or numbers, and no ASCII letter or digit, such as `名前` or `１` | The key is left out: `Order`, `OrderItem` | The code points of the key: `OrderU540DU524D`, `OrderU540DU524DItem` |
| Named as `BaseModel`, `Field`, `Literal` or `UUID` | The run failed if the file also bound that name. If not, the name had no underscore (`UUID`) | A trailing underscore: `BaseModel_` |

Two inline objects can still give one class name, and the run does not
fail. For the properties `line_item` and `lineItem`, one class has a hash
in its name (`OrderPropertiesLineItem1f7g95j`). For the response
components `schema` and `Schema`, the second class has a number
(`SchemaResponse2`), and the run gives a `DUPLICATE_NAME` warning.
