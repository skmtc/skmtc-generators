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
| A boolean, an integer or a number with `enum` | See [Enums of booleans and numbers](#enums-of-booleans-and-numbers) |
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

### Enums of booleans and numbers

| Schema | Python |
|---|---|
| A boolean, with one value | `Annotated[Literal[True], OnlyBool]` or `Annotated[Literal[False], OnlyBool]` |
| A boolean, with `true` and `false` | `bool`: the enum limits nothing |
| An integer, with safe integers only | `Annotated[Literal[1, 2], NotBool]`, in the order of the document |
| An integer, with a value that is not a safe integer | `int` |
| A number, with any enum | `float`: Python has no `Literal` for a float |
| An empty enum | `bool`, `int` or `float` |

- A safe integer is from `-9007199254740991` to `9007199254740991`. The
  parser has already rounded a value outside that range, so a `Literal`
  could hold a wrong value.
- A `null` in the list is `None`, when the schema can be `null`:
  `Annotated[Literal[True, None], OnlyBool] | None`. An enum of `true`,
  `false` and `null` is `bool | None`.
- A `const` in OpenAPI 3.1 and 3.2 is an enum of one value.
- The parser removes an enum that has a value of another type (`1.5` for
  an integer, or `null` when the schema cannot be `null`). It reports
  `INVALID_ENUM`, and the type is `bool` or `int`.
- A boolean or integer enum with no `type` gives `object`. But when that
  schema has a boolean `default` or `example`, the parser reads it as a
  boolean and reports `MISSING_BOOLEAN_TYPE`. It then follows the rows
  of a boolean: `{ enum: [true], default: true }` gives
  `Annotated[Literal[True], OnlyBool]`.
- Outside a union, pydantic refuses a value that is not in the enum. It
  also refuses text, such as `"1"` and `"true"`.
- **Equal values.** Python sees `True`, `1` and `1.0` as equal, and a
  `Literal` takes each of them for the others, also in strict mode. Two
  checks in `_models.py` run before the `Literal` and prevent this.
  `OnlyBool` takes only a boolean. `NotBool` refuses a boolean. Both let
  `None` through, and the `Literal` then accepts or refuses it. Type
  checkers see only the `Literal`: pyright refuses `1` for
  `Literal[True]`, and `True` for `Literal[1, 2]`.
- `1` and `1.0` are one number in JSON. So `1.0` gives `1` for an integer
  enum. In a union with `float`, a value can change between the two.

Outside a union, this is what pydantic does, in lax and in strict mode,
with Python values and with JSON:

| Enum | Value | Result | JSON |
|---|---|---|---|
| `[true]` | `True` | `True` | `true` |
| `[true]` | `False`, `1`, `1.0`, `99`, `"1"` or `"true"` | Refused | |
| `[false]` | `0` or `0.0` | Refused | |
| `[1, 2]` | `1` or `1.0` | `1` | `1` |
| `[1, 2]` | `True`, `False`, `99`, `"1"` or `"true"` | Refused | |
| `[0, 1]` | `True` or `False` | Refused | |

**In a union**, the checks keep the valid values of each member apart,
with the members in each order. With `[false]` beside an integer or a
number, `0` stays a number and `false` stays a boolean. With `Off | Count`,
where `Off` has a field `v` with `[false]` and `Count` has an integer `v`,
`{"v": 0}` is a `Count` and `{"v": false}` is an `Off`. The second, third
and fourth limits below are the exceptions. There are four limits:

- **A value that the document does not allow.** When the enum refuses it,
  another member of the union can still take it or convert it, with no
  error. In the first four examples, lax mode converts the value, and
  strict mode refuses it. The last one is the same in both modes:

  | Union | Value | Result |
  |---|---|---|
  | `[false]` and an integer | `True` | `1` |
  | `[0, 1]` and a boolean | `"1"` | `True` |
  | A `date-time` and `[0]` | `5` | A `datetime`, written as `"1970-01-01T00:00:05Z"` |
  | `Off` and `Count` | `{"v": true}` | `Count(v=1)` |
  | `Cust`, with the fields `id` and `name`, and `Gone`, with `id` and `deleted` (`[true]`) | `{"id": "a", "deleted": false}` | A `Cust`, with `deleted` as an extra key |

- **A whole float, in a union that has these members in this order:** an
  integer enum, then a boolean, a `date-time` or a `date`, then an integer
  with no enum. Other members can be between them. In lax mode, a valid
  whole float (`1.0`, not `1`) that the enum does not have can go to the
  member before the integer. The same happens in a union of models that
  have these types in one field.

  | Union | Value | Result | Written as |
  |---|---|---|---|
  | `[0]`, a boolean and an integer | `1.0` | `True` | `true` |
  | `[0]`, a `date-time` and an integer | `1700000000.0` | A `datetime` | `"2023-11-14T22:13:20Z"` |
  | `[0]`, a `date` and an integer | `86400.0` | A `date` | `"1970-01-02"` |

  An integer without `.0` does not change, and strict mode does not
  convert the float. pydantic does this with no enum too: `bool | int`,
  `datetime | int` and `date | int` give the same results. With 0.2.0, the
  enum was an `int` at the start of the union, and it took the float.

  To keep the number, put the integer with no enum before the boolean, the
  `date-time` or the `date`, in the document or with an overlay. Do the
  same for the models of a union. This advice needs one order for the
  same members: see the next limit.

- **The order of a union.** Python 3.12 and 3.13 keep the unions that
  they made, and see the same members in another order as equal. So a
  union can get the order of a union with the same members that was made
  before it, in the same program. Python 3.14 does not do this. Alone,
  this union reads `86400.0` as `86400`:

  ```python
  int | date | Annotated[Literal[False], OnlyBool]
  ```

  When `date | int | Annotated[Literal[False], OnlyBool]` is made first,
  it reads `86400.0` as the `date` `1970-01-02`. Keep one order for the
  same members, in the document or with an overlay. 0.2.0 had this limit
  for a string enum, and
  [#212](https://github.com/skmtc/skmtc-generators/issues/212) is about
  it.

- **An integer that only a number allows.** In a union of an integer
  enum and a `number`, in either order, an integer that is not in the
  enum is valid only as the `number`. So it becomes a `float`, as with
  each `number`. With `[0, 1]` and a `number`, `5` becomes `5.0`, and
  `12345678901234567` becomes `1.2345678901234568e+16`: a large integer
  loses digits. This is new for this union: with 0.2.0, the enum was an
  `int`, and it kept each integer. To keep the integer, add a plain
  integer member to the union, in the document or with an overlay.

## Set up a project

1. Point `basePath` at the folder of your Python package. Models go to
   `types/` in it.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Python
   reads the dot in `pet.generated.py` as a package.
3. Copy `base-files/_models.py` into the package. It defines the
   `BaseModel` that each generated model extends, and the checks
   `OnlyBool` and `NotBool`. It is yours to change.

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
  discriminator. A boolean or integer enum cannot be one in a clone
  either: pydantic refuses a discriminator that has a `BeforeValidator`.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.

## Changed in 0.3.0

**Copy `base-files/_models.py` into your project again, and keep your own
changes to it.** The generated models now import `OnlyBool` and `NotBool`
from it. With the old file, each module that uses one fails when it is
imported (`ImportError: cannot import name 'OnlyBool'`).

0.3.0 keeps the values of a boolean and an integer enum. With 0.2.0,
`enum: [true]` gave `bool` and `enum: [1, 2]` gave `int`, so `False` and
`99` passed. A boolean or integer `const` changes in the same way. So does
an enum of one boolean value with no `type`, when the schema has a boolean
`default` or `example`. See
[Enums of booleans and numbers](#enums-of-booleans-and-numbers). These
changes can break your code:

- **New values.** Outside a union, a value that the API adds later, and
  that the document does not name, now fails the response, as it does for
  a string enum. Add the value to the document, or apply an overlay to
  it, then generate the models again.
- **Text.** pydantic read `"1"` as an `int` and `"true"` as a `bool`.
  Outside a union, an enum now refuses them.
- **Numbers and booleans.** In lax mode, pydantic read `1` as a `bool`
  and `true` as an `int`. Outside a union, a boolean enum now refuses
  `1`, and an integer enum refuses `true`.
- **Unions.** When the enum refuses a value that the document does not
  allow, another member can take it or convert it, with no error. `oneOf`
  of `[false]` and an integer gave `True` for `true`, and now gives `1`. A
  response of a union of models can be another class than before. With
  0.2.0, `{"id": "a", "deleted": false}` was a `Gone`, and it is now a
  `Cust` (see the examples above).
- **Whole floats in a union.** In lax mode, a valid whole float can now
  change in a union of an integer enum, then a boolean, a `date-time` or
  a `date`, then an integer with no enum. `[0]`, a `date-time` and an
  integer gave `1700000000` for `1700000000.0`, and now give a `datetime`.
  The second limit above has an example of each, and how to prevent it.
- **The order of a union.** A union can get the order of a union with the
  same members that was made before it. With a string enum, 0.2.0 already
  did this. It can now happen for a boolean or an integer enum too. The
  third limit above has an example.
- **An integer that only a number allows.** In a union of an integer
  enum and a `number`, an integer that is not in the enum now becomes a
  `float`, and a large one loses digits. With `[0, 1]` and a `number`,
  `12345678901234567` gave `12345678901234567`, and now gives
  `1.2345678901234568e+16`. The fourth limit above says how to prevent it.
- **Errors.** A check gives an error of the type `only_bool` or
  `not_bool`. In a union, the place of an error has the name of the check
  and the enum. It was `bool` with 0.2.0, and is now
  `function-before[_only_bool(), literal[False]]`.
- **Strict mode.** A strict `int` refuses `1.0`. An integer enum accepts
  it, and gives `1`.
- **Types.** A type checker refuses an `int` or a `bool` variable where the
  type is now a `Literal`. Give the variable the type of the field.
- **Names.** A model named `Annotated`, `NotBool` or `OnlyBool` gets a
  trailing underscore (`Annotated_`).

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
