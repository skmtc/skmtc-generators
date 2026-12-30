# @skmtc/gen-typeddict

A [`TypedDict`](https://docs.python.org/3/library/typing.html#typing.TypedDict)
for each schema of an OpenAPI document. The output imports from `typing`
only: it needs no library. The output targets Python 3.12 or later.

```python
class OrderTypedDict(TypedDict):
    """An order."""
    id: str
    """The id of the order."""
    status: OrderStatusTypedDict

    shipTo: NotRequired[AddressTypedDict]

    notes: NotRequired[str | None]


type OrderStatusTypedDict = Literal["pending", "shipped", "delivered"]
```

A `TypedDict` adds nothing when the program runs. It tells an editor and
a type checker which keys a plain dict has: the value of `json.loads`,
or a dict that you write as a request body.

```python
order: OrderTypedDict = {"id": "o_1", "status": "pending"}
```

Use `@skmtc/gen-pydantic` when you need the data checked when the
program runs.

## What it writes

| Schema | Python |
|---|---|
| An object with properties | `class NameTypedDict(TypedDict)` |
| A property that is not required | `NotRequired[T]` |
| A value that can be `null` | `T \| None` |
| An inline object, enum or union | A model in a module of its own. The parser makes it a component and names it from its place in the document: `Order.shipTo` gives `OrderPropertiesShipToTypedDict` in `order_properties_ship_to_typed_dict.py` |
| `additionalProperties` only | `dict[str, T]` |
| An object with no properties | `dict[str, object]` |
| A string with `enum` | `Literal["a", "b"]`. A `null` in the list is `None` |
| A boolean with an `enum` of one value | `Literal[True]` or `Literal[False]` |
| An integer with `enum` | `Literal[1, 2]`, with the values in the order of the document |
| `oneOf`, `anyOf` | `A \| B` |
| An array | `list[T]` |
| A schema with no type | `object` |
| Any schema that is not an object with properties | A `type` alias |
| A body or a response that is an array or a scalar | No module. A component of the document that is one has a module |

- `additionalProperties: true` and `additionalProperties: {}` mean the
  same and give the same output: `T` is `object`.
- A key keeps its name on the wire. `shipTo` stays `shipTo`: a
  `TypedDict` describes the JSON object itself, and it has no alias.
- A string with a format stays `str`. `json.loads` gives a string for a
  date.
- Each name ends with `TypedDict`. A project can then have a pydantic
  model of the same schema (`Order`), and one module can name both.
- The description of a model is its docstring. The description of a
  property is a string below its key, which an editor shows.
- Two models that refer to each other import each other below their
  definitions, so that Python can load either one first.
- One `TypedDict` serves a request and a response. A `readOnly` or
  `writeOnly` key is in one of the two only, so it is never required.

### The functional form

A model with a key that the class form cannot hold is an assignment, not
a class:

```python
ReactionsTypedDict = TypedDict("ReactionsTypedDict", {"+1": "int", "first-name": NotRequired["str"]})
"""The reactions to a comment."""
```

Such a key is one that is not a Python name (`+1`, `first-name`), a
keyword (`class`), or a name that Python changes in a class body: a key
that starts with `__` and does not end with it (`__v`). A key named as a
type (`list`, `str`, `object`) stays in the class form.

In this form each type is a string, and `NotRequired` is outside the
string. Python reads the values of a call when the module loads. A type
that names the model itself, or a model that is not loaded yet, is not
defined then. A string is read only when it is needed.

## What works when the program runs

| | Class form | Functional form |
|---|---|---|
| A type checker (pyright, mypy) | Yes | Yes |
| `typing.get_type_hints(Model, include_extras=True)` | Yes | Yes |
| pydantic's `TypeAdapter(Model)` | Yes | Yes |
| `Model.__required_keys__`, `Model.__optional_keys__` | No: each key is in `__required_keys__` | Yes |
| `Model.__annotations__` | `ForwardRef` values | `ForwardRef` values; `NotRequired[ForwardRef(…)]` for an optional key |

Each module starts with `from __future__ import annotations`, so that a
model can name one that is defined after it. With that line, Python does not
read `NotRequired` when it makes a class. This is also true in Python
3.13 and 3.14. A library that uses `__required_keys__` with no
correction, such as cattrs, then makes each key required. Read the
required keys from `get_type_hints`.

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

`typed_dicts/cake_typed_dict.py`:

```python
from __future__ import annotations

from typing import NotRequired, TypedDict

from .cake_properties_nutrition_typed_dict import CakePropertiesNutritionTypedDict
from .decoration_typed_dict import DecorationTypedDict
from .flavor_typed_dict import FlavorTypedDict
from .money_typed_dict import MoneyTypedDict


class CakeTypedDict(TypedDict):
    """A cake that the shop sells."""

    id: NotRequired[str]

    name: str

    sku: NotRequired[str]
    """The stock number of the cake."""
    flavor: FlavorTypedDict

    price: MoneyTypedDict

    layers: int

    vegan: NotRequired[bool]

    rating: NotRequired[float]

    tags: NotRequired[list[str]]

    decoration: NotRequired[DecorationTypedDict]

    nutrition: NotRequired[CakePropertiesNutritionTypedDict]

    recipeNotes: NotRequired[str]
    """Notes for the bakers. The shop does not send them back."""
    shape: NotRequired[str]
    """Use `tags`."""
    retiredAt: NotRequired[str | None]

    createdAt: NotRequired[str]
```

`typed_dicts/order_typed_dict.py`:

```python
from __future__ import annotations

from typing import NotRequired, TypedDict

from .customer_typed_dict import CustomerTypedDict
from .money_typed_dict import MoneyTypedDict
from .order_item_typed_dict import OrderItemTypedDict
from .order_properties_delivery_typed_dict import OrderPropertiesDeliveryTypedDict
from .order_status_typed_dict import OrderStatusTypedDict
from .priority_typed_dict import PriorityTypedDict


class OrderTypedDict(TypedDict):
    """An order that the shop took."""

    id: NotRequired[str]

    customer: CustomerTypedDict

    items: list[OrderItemTypedDict]

    status: OrderStatusTypedDict

    priority: NotRequired[PriorityTypedDict]

    total: MoneyTypedDict

    delivery: OrderPropertiesDeliveryTypedDict

    giftWrap: NotRequired[bool]

    notes: NotRequired[str | None]

    placedAt: str
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-typeddict/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-typeddict)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your Python package. Models go to
   `typed_dicts/` in it.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Python
   reads the dot in `pet.generated.py` as a package.
3. Add an empty `__init__.py` to `typed_dicts/`. The generator does not
   write it. Python imports the folder without it, but a tool that
   builds a package, such as `setuptools.find_packages()`, leaves the
   folder out.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-typeddict
```

Edit the source in `.skmtc/<project>/gen-typeddict/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step. The names, the suffix `TypedDict` and the choice of form
are in `src/base.ts`.

## Limits

- `additionalProperties` beside properties gives the declared
  properties only. Python 3.12 has no form for typed extra keys in a
  `TypedDict`.
- These enums stay a plain type, with no check of their values:
  - A boolean with `true` and `false` is `bool`: the enum limits
    nothing.
  - An integer with a value outside the safe range (`2 ** 53` or more,
    or `-(2 ** 53)` or less) is `int`. The parser can have rounded the value, so a `Literal`
    could hold a wrong one.
  - A number is `float`. Python has no `Literal` of a float.
  - An empty `enum`, one with `null` only, and one that the parser
    removes because a value has the wrong type (`INVALID_ENUM`), give
    the type with no enum.
- A type checker keeps `True` and `1` apart: it refuses `1` for
  `Literal[True]`, and `True` for `Literal[1, 2]`. pydantic's
  `TypeAdapter` of these types does not. It takes `1` as `True`, and
  with `float | Literal[False]` it reads `0` as `False`. For checks when
  the program runs, use `@skmtc/gen-pydantic`, which adds a check of the
  type of the value.
- An `allOf` that keeps a `$ref` stops the run with a message. Set
  `settings.parse.intersections` to `"merge"`.
- A union is its members. It has no discriminator form.
- A type alias gets the suffix too: `OrderStatusTypedDict` is a
  `Literal`, not a dict.
- In the functional form, the description of a property has no place,
  and is left out. The description of the model is below the assignment.
- Python cannot write a `TypedDict` where a type is written. An object
  with properties in that position stops the run with a message. The
  parser makes each object of the document a component, so only an
  object that another generator builds can get there.
- Some keys give a name with a hash in it: the key `名前` of `Order`
  gives `OrderProperties1cadmz3TypedDict`, and `x-kind` of `Node` gives
  `NodePropertiesXKinditfrm8TypedDict`. To get a better name, move the schema to `components.schemas` under a name of its own,
  in the document or with an overlay.
- A project that also has pydantic models can have one name twice: the
  schemas `Item` and `ItemTypedDict` give the `TypedDict` of the first
  and the model of the second the same name. A module that names both
  cannot be written.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.

## Changed in 0.2.0

A boolean enum with one value and an integer enum now keep their values
as a `Literal` (see "What it writes"). Before, they were `bool` and
`int`. A `const` of OpenAPI 3.1 on a boolean or an integer changes in
the same way, because the parser reads it as an enum of one value.

For a type checker: code that gives such a key a value outside its
enum, or a plain `bool` or `int` variable, now gets an error. Narrow the
value first, or correct the document when the API has a value that it
does not name.

When the program runs, a `TypedDict` still checks nothing. **If you
give a model to pydantic's `TypeAdapter`, it now reads some values that
the document allows in another way**, because pydantic takes `True`,
`1` and `1.0` for each other in a plain `Literal`:

| Type of the key | Value | 0.1.0 | 0.2.0 |
|---|---|---|---|
| `Literal[False] \| int` | `0` | `0` | `False` |
| `Literal[0, 1] \| float` | `5` | `5` | `5.0` |
| `Literal[0, 1] \| float` | `1.0` | `1.0` | `1` |

It also refuses a value outside an enum. If your code reads API data
with a `TypeAdapter`, use `@skmtc/gen-pydantic` for those models: its
types keep a boolean and an integer apart.
