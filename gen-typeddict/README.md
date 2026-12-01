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
| An inline object with properties | A `TypedDict` beside the definition that uses it, named from its place in the document (`OrderShipToTypedDict`) |
| `additionalProperties` only | `dict[str, T]` |
| An object with no properties | `dict[str, object]` |
| A string with `enum` | `Literal["a", "b"]`. A `null` in the list is `None` |
| A boolean, an integer or a number with `enum` | See [Enums of booleans and numbers](#enums-of-booleans-and-numbers) |
| `oneOf`, `anyOf` | `A \| B` |
| An array | `list[T]` |
| A schema with no type | `object` |
| Any schema that is not an object with properties | A `type` alias |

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

### Enums of booleans and numbers

| Schema | Python |
|---|---|
| A boolean, with one value | `Literal[True]` or `Literal[False]` |
| A boolean, with `true` and `false` | `bool`: the enum limits nothing |
| An integer, with safe integers only | `Literal[1, 2]`, in the order of the document |
| An integer, with a value that is not a safe integer | `int` |
| A number, with any enum | `float`: Python has no `Literal` for a float |
| An empty enum | `bool`, `int` or `float` |

- A safe integer is from `-9007199254740991` to `9007199254740991`. The
  parser has already rounded a value outside that range, so a `Literal`
  could hold a wrong value.
- A `null` in the list is `None`, when the schema can be `null`:
  `Literal[True, None] | None`. An enum of `true`, `false` and `null` is
  `bool | None`.
- A `const` in OpenAPI 3.1 and 3.2 is an enum of one value.
- The parser removes an enum that has a value of another type (`1.5` for
  an integer, or `null` when the schema cannot be `null`). It reports
  `INVALID_ENUM`, and the type is `bool` or `int`.
- A boolean or integer enum with no `type` gives `object`. But when that
  schema has a boolean `default` or `example`, the parser reads it as a
  boolean and reports `MISSING_BOOLEAN_TYPE`. It then follows the rows
  of a boolean: `{ enum: [true], default: true }` gives `Literal[True]`.
- **Equal values.** Python sees `True`, `1` and `1.0` as equal, and
  `False`, `0` and `0.0`. pyright tells them apart: it refuses `1` for
  `Literal[True]`, and `True` and `1.0` for `Literal[1, 2]`. pydantic's
  `TypeAdapter` does not, also in strict mode: it accepts `1` for
  `Literal[True]`, and gives `True`. The models of
  `@skmtc/gen-pydantic` have a check for this, and a `TypedDict` has
  none.
- **Equal values in a union.** With a `TypeAdapter`, a valid value can
  change, with no error. `Literal[False] | int` reads `0` as `False`, and
  `Literal[0, 1] | bool` reads `True` as `1`. When the other member is an
  integer with no enum, put the member with the boolean enum last, in the
  document or with an overlay. `int | Literal[False]` keeps `0` and
  `False`, but it still reads `0.0` as `False`. When the key can be
  `null`, this advice needs one order for the same members. Python 3.12
  and 3.13 keep the unions that they made, and see the same members in
  another order as equal. So `int | Literal[False] | None` reads `0` as `False` when
  `Literal[False] | int | None` was made before it in the same program.
  Keep one order for the same members, in the document or with an
  overlay. [#212](https://github.com/skmtc/skmtc-generators/issues/212)
  is about it. The order does not help
  in two cases. When the other member is a number,
  `float | Literal[False]` reads `0` as `False`. When both members are
  enums with equal values, the first one takes both:
  `Literal[1] | Literal[True]` reads `True` as `1`, and
  `Literal[True] | Literal[1]` reads `1` as `True`. Use
  `@skmtc/gen-pydantic` when you need these values checked.
- **An integer that only a number allows.** `Literal[0, 1] | float`, in
  either order, reads an integer that is not in the enum as a `float`, as
  each `float` does: `5` becomes `5.0`, and `12345678901234567` becomes
  `1.2345678901234568e+16`. With 0.1.0, the enum was an `int`, and a
  `TypeAdapter` kept each integer. To keep it, add a plain integer member
  to the union, in the document or with an overlay.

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
- An `allOf` that keeps a `$ref` stops the run with a message. Set
  `settings.parse.intersections` to `"merge"`.
- A union is its members. It has no discriminator form.
- A type alias gets the suffix too: `OrderStatusTypedDict` is a
  `Literal`, not a dict.
- In the functional form, the description of a property has no place,
  and is left out. The description of the model is below the assignment.
- The class name of an inline object comes from its place in the
  document only. Three faults follow, and each one fails the run. The
  run then writes no file.
  - Two inline objects of one file give one class name: the keys
    `ship_to` and `shipTo` of one object both give
    `OrderShipToTypedDict`. The message says `has two schemas for the
    class 'OrderShipToTypedDict'` and names the file and the place of
    each schema.
  - An inline object has the name of a model that its file imports:
    `Order.shipTo` beside a component named `OrderShipTo`. The message
    says `binds the name 'OrderShipToTypedDict' twice` and names the
    file and the module of the import.
  - An inline object has the name of the model of its own file: a key
    with no letter or number (`*`), or an alias `SpecialOrder` of
    `Special` with an inline `order`. The message says `Registered
    definition mismatch` and names the class and the file.

  To fix any of them, move the inline object to `components.schemas`
  under a name of its own, in the document or with an overlay. Or clone
  the generator and change `toInlineModelName` in `src/base.ts`.
- A project that also has pydantic models can have one name twice: the
  schemas `Item` and `ItemTypedDict` give the `TypedDict` of the first
  and the model of the second the same name. A module that names both
  cannot be written.
- Imports are in three sorted groups. The standard library and
  third-party modules are in one group: run your formatter to part them.

## Changed in 0.2.0

0.2.0 keeps the values of a boolean and an integer enum. With 0.1.0,
`enum: [true]` gave `bool` and `enum: [1, 2]` gave `int`, so `False` and
`99` passed a type checker. A boolean or integer `const` changes in the
same way. So does an enum of one boolean value with no `type`, when the
schema has a boolean `default` or `example`. See
[Enums of booleans and numbers](#enums-of-booleans-and-numbers). These
changes can break your code:

- **Types.** A type checker refuses an `int` or a `bool` variable where the
  type is now a `Literal`. Give the variable the type of the key.
- **New values.** The type does not have a value that the API adds later
  and that the document does not name. A `TypedDict` checks nothing when
  the program runs. But if a library checks the data against it, such as
  pydantic's `TypeAdapter`, that value now fails the response outside a
  union, as it does for a string enum. In a union, another member can
  take it or convert it, with no error: in lax mode,
  `Literal[False] | int` reads `True` as `1`. Add the value to the
  document, or apply an overlay to it, then generate the types again.
- **Text.** `TypeAdapter` read `"1"` as an `int` and `"true"` as a `bool`.
  Outside a union, a `Literal` refuses them.
- **Equal values.** In strict mode, `TypeAdapter` refused `1` for `bool`,
  and `True` and `1.0` for `int`. It accepts them for a `Literal`. In a
  union, it can also change a valid value. See "Equal values in a union"
  in [Enums of booleans and numbers](#enums-of-booleans-and-numbers).
- **The order of a union.** A union that can be `None` can get the order
  of a union with the same members that was made before it, in the same
  program. With a string enum, 0.1.0 already did this. It can now happen
  for a boolean or an integer enum too, and then a `TypeAdapter` can read
  `0` as `False`. See "Equal values in a union".
- **An integer that only a number allows.** With an integer enum beside a
  `number`, a `TypeAdapter` now reads an integer that is not in the enum
  as a `float`, and a large one loses digits. See "An integer that only a
  number allows" in
  [Enums of booleans and numbers](#enums-of-booleans-and-numbers).
