"""Gives valid and invalid values to the models of `toEnumDocument`.

The README says what pydantic accepts for each enum, and what it gives. Run
it with the folder that holds the `models` package on the path:
    python enum_check.py <folder>
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import date, datetime, timezone
from importlib import import_module
from typing import Any, Callable, Union

from pydantic import TypeAdapter, ValidationError

sys.path.insert(0, sys.argv[1])

from models.types.annotated import Annotated_  # noqa: E402
from models.types.bad_flag import BadFlag  # noqa: E402
from models.types.binary import Binary  # noqa: E402
from models.types.count import Count  # noqa: E402
from models.types.count_or_off import CountOrOff  # noqa: E402
from models.types.customer import Customer  # noqa: E402
from models.types.customer_or_gone import CustomerOrGone  # noqa: E402
from models.types.deleted import Deleted  # noqa: E402
from models.types.deleted_field import DeletedField  # noqa: E402
from models.types.deleted_items import DeletedItems  # noqa: E402
from models.types.deleted_keyed import DeletedKeyed  # noqa: E402
from models.types.deleted_union import DeletedUnion  # noqa: E402
from models.types.false_by_example import FalseByExample  # noqa: E402
from models.types.false_or_integer import FalseOrInteger  # noqa: E402
from models.types.flag import Flag  # noqa: E402
from models.types.gone import Gone  # noqa: E402
from models.types.gone_or_customer import GoneOrCustomer  # noqa: E402
from models.types.highest import Highest  # noqa: E402
from models.types.kept import Kept  # noqa: E402
from models.types.level import Level  # noqa: E402
from models.types.level_field import LevelField  # noqa: E402
from models.types.level_items import LevelItems  # noqa: E402
from models.types.literal import Literal_  # noqa: E402
from models.types.lowest import Lowest  # noqa: E402
from models.types.maybe_deleted import MaybeDeleted  # noqa: E402
from models.types.maybe_flag import MaybeFlag  # noqa: E402
from models.types.maybe_level import MaybeLevel  # noqa: E402
from models.types.moment import Moment  # noqa: E402
from models.types.named_as_imports import NamedAsImports  # noqa: E402
from models.types.not_bool import NotBool_  # noqa: E402
from models.types.null_not_listed import NullNotListed  # noqa: E402
from models.types.off import Off  # noqa: E402
from models.types.off_or_count import OffOrCount  # noqa: E402
from models.types.only_bool import OnlyBool_  # noqa: E402
from models.types.only_null_flag import OnlyNullFlag  # noqa: E402
from models.types.only_null_level import OnlyNullLevel  # noqa: E402
from models.types.time_or_zero import TimeOrZero  # noqa: E402
from models.types.too_high import TooHigh  # noqa: E402
from models.types.true_by_default import TrueByDefault  # noqa: E402
from models.types.whole_rate import WholeRate  # noqa: E402
from models.types.zero import Zero  # noqa: E402

Read = Callable[[object], Any]


def readers(type_: Any) -> dict[str, Read]:
    """Each way that pydantic reads a value: Python or JSON, in lax or strict mode."""
    adapter: TypeAdapter[Any] = TypeAdapter(type_)

    return {
        "lax": lambda value: adapter.validate_python(value),
        "strict": lambda value: adapter.validate_python(value, strict=True),
        "lax JSON": lambda value: adapter.validate_json(json.dumps(value)),
        "strict JSON": lambda value: adapter.validate_json(json.dumps(value), strict=True),
    }


def accepts(type_: Any, value: object, result: object, written: str) -> None:
    """Each way gives `result`, of its own type, and it is written as `written`."""
    for way, read in readers(type_).items():
        actual = read(value)
        # `True == 1` in Python, so the types are compared too.
        assert actual == result and type(actual) is type(result), (type_, value, way, actual)
        assert TypeAdapter(type_).dump_json(actual).decode() == written, (type_, value, way, actual)


def refuses(type_: Any, *values: object) -> None:
    for value in values:
        for way, read in readers(type_).items():
            try:
                actual = read(value)
            except ValidationError:
                continue

            raise AssertionError(f"{type_} gave {actual!r} for {value!r} ({way})")


def converts(type_: Any, value: object, result: object, written: str) -> None:
    """Lax mode gives `result`, of its own type. Strict mode refuses `value`."""
    ways = readers(type_)

    for way in ("lax", "lax JSON"):
        actual = ways[way](value)
        assert actual == result and type(actual) is type(result), (type_, value, way, actual)
        assert TypeAdapter(type_).dump_json(actual).decode() == written, (type_, value, way, actual)

    for way in ("strict", "strict JSON"):
        try:
            actual = ways[way](value)
        except ValidationError:
            continue

        raise AssertionError(f"{type_} gave {actual!r} for {value!r} ({way})")


def lax(type_: Any, value: object) -> Any:
    return TypeAdapter(type_).validate_python(value)


def is_same(value: object, other: object) -> bool:
    """The same JSON value. A boolean is not a number, and `1` and `1.0` are one number."""
    return isinstance(value, bool) == isinstance(other, bool) and value == other


def load(name: str) -> Any:
    """The definition `FalseOrInteger`, from `types/false_or_integer.py`."""
    module = re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()

    return getattr(import_module(f"models.types.{module}"), name)


def keeps(name: str, *values: object, whole_floats: tuple[float, ...] = ()) -> None:
    """Each valid value of a union keeps its type and its JSON value, with the members in both orders.

    A strict `int` refuses each of `whole_floats`, as it did with 0.2.0. They are read in lax mode only.
    """
    for union in (name, f"{name}Reversed"):
        type_, holder = load(union), load(f"{union}Holder")

        for value in (*values, *whole_floats):
            for way, read in readers(type_).items():
                if value in whole_floats and isinstance(value, float) and "strict" in way:
                    continue

                actual = read(value)
                written = json.loads(TypeAdapter(type_).dump_json(actual))
                assert is_same(value, actual) and is_same(value, written), (union, value, way, actual, written)

            # A field, an array, a map and an optional field.
            given: dict[str, Any] = {"value": value, "items": [value], "entries": {"a": value}, "maybe": value}
            ways = {"constructor": lambda given: holder(**given), **readers(holder)}

            for way, read in ways.items():
                if value in whole_floats and isinstance(value, float) and "strict" in way:
                    continue

                model = read(given)
                written = json.loads(model.model_dump_json())
                places = [
                    (model.value, written["value"]),
                    (model.items[0], written["items"][0]),
                    (model.entries["a"], written["entries"]["a"]),
                    (model.maybe, written["maybe"]),
                ]
                assert all(is_same(value, a) and is_same(value, b) for a, b in places), (union, value, way, places)


# A boolean enum of one value takes only a boolean.
accepts(Deleted, True, True, "true")
refuses(Deleted, False, 0, 1, 1.0, 99, "1", "true", None)

accepts(Kept, False, False, "false")
refuses(Kept, True, 0, 0.0, 1, "0", "false", None)

# An integer enum takes no boolean. `1.0` is the number `1` in JSON.
accepts(Level, 1, 1, "1")
accepts(Level, 2, 2, "2")
accepts(Level, 1.0, 1, "1")
refuses(Level, True, False, 0, 3, 99, 1.5, "1", "true", None)

accepts(Binary, 0, 0, "0")
accepts(Binary, 0.0, 0, "0")
refuses(Binary, True, False, "0", None)

accepts(Zero, 0, 0, "0")
refuses(Zero, False, 1, True, "0", None)

# The first and the last safe integer.
accepts(Highest, 9007199254740991, 9007199254740991, "9007199254740991")
accepts(Lowest, -9007199254740991, -9007199254740991, "-9007199254740991")
refuses(Highest, 9007199254740990, 9007199254740992)
refuses(Lowest, -9007199254740990, -9007199254740992)

# `null`, in the list, beside it, and alone.
accepts(MaybeDeleted, None, None, "null")
accepts(MaybeDeleted, True, True, "true")
refuses(MaybeDeleted, False, 1, "true")
accepts(MaybeLevel, None, None, "null")
accepts(MaybeLevel, 0, 0, "0")
refuses(MaybeLevel, 2, True, False, "0")
accepts(NullNotListed, None, None, "null")
refuses(NullNotListed, 2, True, "1")
accepts(MaybeFlag, None, None, "null")
accepts(MaybeFlag, False, False, "false")
accepts(OnlyNullFlag, None, None, "null")
accepts(OnlyNullLevel, None, None, "null")
refuses(OnlyNullFlag, False, 0)
refuses(OnlyNullLevel, False, 0)

# Both checks let `None` through. The `Literal` then takes it only when its
# list has it, also with no `| None` beside it.
assert lax(MaybeDeleted.__value__.__args__[0], None) is None
assert lax(MaybeLevel.__value__.__args__[0], None) is None

# No `type`, and a boolean `default` or `example`: the rules of a boolean.
accepts(TrueByDefault, True, True, "true")
refuses(TrueByDefault, False, 1)
accepts(FalseByExample, False, False, "false")
refuses(FalseByExample, True, 0)

# The trap: with no check, a `Literal` takes an equal value of the other
# member, with no error. `0` was `False` in `Literal[False] | int`, and in
# `float | Literal[False]`.
keeps("FalseOrInteger", 0, 1, 5, False, whole_floats=(0.0, 1.0))
keeps("TrueOrInteger", 0, 1, 5, True, whole_floats=(0.0, 1.0))
keeps("FalseOrNumber", 0, 0.0, 1, 1.0, 1.5, False)
keeps("TrueOrNumber", 0, 0.0, 1, 1.0, 1.5, True)
keeps("BinaryOrBoolean", 0, 0.0, 1, 1.0, True, False)
keeps("BinaryOrNumber", 0, 0.0, 1, 1.0, 1.5)
keeps("OneOrTrue", 1, 1.0, True)

# The third limit in the README: an integer that only the `number` member
# allows becomes a `float`, in both orders, as with each `number`. A large
# one loses digits. `accepts` compares the type and the JSON text, because
# `is_same` sees `5` and `5.0` as one value. The advice, a plain integer
# member, keeps both exact.
for only_number in ("BinaryOrNumber", "BinaryOrNumberReversed"):
    accepts(load(only_number), 5, 5.0, "5.0")
    accepts(load(only_number), 12345678901234567, 1.2345678901234568e16, "1.2345678901234568e+16")

for advised in ("BinaryOrIntegerOrNumber", "NumberOrIntegerOrBinary"):
    accepts(load(advised), 5, 5, "5")
    accepts(load(advised), 12345678901234567, 12345678901234567, "12345678901234567")
    accepts(load(advised), 1, 1, "1")

# The same in a union of models: `{"v": 0}` is a `Count`, and `{"v": false}` is an `Off`.
for off_or_count in (OffOrCount, CountOrOff):
    accepts(off_or_count, {"v": 0}, Count(v=0), '{"v":0}')
    accepts(off_or_count, {"v": 1}, Count(v=1), '{"v":1}')
    accepts(off_or_count, {"v": False}, Off(v=False), '{"v":false}')

for customer_or_gone in (CustomerOrGone, GoneOrCustomer):
    accepts(customer_or_gone, {"id": "a", "deleted": True}, Gone(id="a", deleted=True), '{"id":"a","deleted":true}')
    accepts(customer_or_gone, {"id": "a", "name": "b"}, Customer(id="a", name="b"), '{"id":"a","name":"b"}')

# The limit in the README, which no check of a `Literal` can prevent. In lax
# mode, a whole float that the integer enum does not have goes to a
# boolean, a `date-time` or a `date` that is before the plain integer.
# pydantic does the same with no enum. `Union[…]` builds each union at
# once, so that its order does not come from Python's cache (#212).
limits: list[tuple[str, Any, float, object, str]] = [
    ("Boolean", bool, 1.0, True, "true"),
    ("Time", datetime, 1700000000.0, datetime(2023, 11, 14, 22, 13, 20, tzinfo=timezone.utc), '"2023-11-14T22:13:20Z"'),
    ("Date", date, 86400.0, date(1970, 1, 2), '"1970-01-02"'),
]

for name, member, whole_float, result, written in limits:
    converts(Union[member, int], whole_float, result, written)
    converts(load(f"ZeroOr{name}OrInteger"), whole_float, result, written)

    # An integer without `.0` does not change.
    number = int(whole_float)
    accepts(load(f"ZeroOr{name}OrInteger"), number, number, f"{number}")

    # The advice: with the plain integer before that member, the float is
    # the integer. A strict `int` refuses it. The other values stay.
    advised = load(f"ZeroOrIntegerOr{name}")
    converts(advised, whole_float, number, f"{number}")
    accepts(advised, number, number, f"{number}")
    accepts(advised, 0, 0, "0")
    # JSON has text for a date, so it is read as JSON only.
    kept = TypeAdapter(advised).validate_json(written)
    assert kept == result and type(kept) is type(result), (name, kept)

# The same in a union of models with these types in a field.
moment = datetime(2023, 11, 14, 22, 13, 20, tzinfo=timezone.utc)
converts(load("NilOrMomentOrCount"), {"v": 1700000000.0}, Moment(v=moment), '{"v":"2023-11-14T22:13:20Z"}')
accepts(load("NilOrMomentOrCount"), {"v": 1700000000}, Count(v=1700000000), '{"v":1700000000}')
converts(load("NilOrCountOrMoment"), {"v": 1700000000.0}, Count(v=1700000000), '{"v":1700000000}')
assert lax(load("NilOrCountOrMoment"), {"v": "2023-11-14T22:13:20Z"}) == Moment(v=moment)

# A value that the document does not allow: another member can still convert it.
for reads_true in (FalseOrInteger, load("FalseOrIntegerReversed")):
    converts(reads_true, True, 1, "1")

converts(load("BinaryOrBoolean"), "1", True, "true")
converts(TimeOrZero, 5, datetime(1970, 1, 1, 0, 0, 5, tzinfo=timezone.utc), '"1970-01-01T00:00:05Z"')
accepts(TimeOrZero, 0, 0, "0")

for off_or_count in (OffOrCount, CountOrOff):
    converts(off_or_count, {"v": True}, Count(v=1), '{"v":1}')

# The other class can take it too, with the key as an extra one.
for customer_or_gone in (CustomerOrGone, GoneOrCustomer):
    for way, read in readers(customer_or_gone).items():
        customer = read({"id": "a", "deleted": False})
        assert type(customer) is Customer and customer.model_extra == {"deleted": False}, (way, customer)

# The rows that stay as they were: no value is refused for the enum, and
# pydantic still reads text.
assert lax(Flag, "true") is True and lax(Flag, False) is False
assert lax(BadFlag, "true") is True and lax(BadFlag, False) is False
assert lax(TooHigh, "1") == 1 and lax(TooHigh, 9007199254740993) == 9007199254740993
assert lax(WholeRate, 1.5) == 1.5 and lax(WholeRate, "1") == 1.0

# Each place of a schema: a field, a field with an alias, an array and a union.
assert DeletedField(value=True).model_dump_json() == '{"value":true}'
assert DeletedKeyed(x_value=True).model_dump_json(by_alias=True) == '{"x-value":true}'
accepts(LevelField, {"value": 1.0}, LevelField(value=1), '{"value":1}')
refuses(DeletedField, {"value": False}, {"value": 1}, {"value": "true"})
refuses(DeletedKeyed, {"x-value": False}, {"x-value": 1})
refuses(LevelField, {"value": 99}, {"value": True}, {"value": "1"})
refuses(DeletedItems, [True, False], [1])
refuses(LevelItems, [1, 99], [True])
refuses(DeletedUnion, False, 1)
accepts(DeletedUnion, "true", "true", '"true"')

# The constructor checks a value too.
wrong: list[tuple[Any, object]] = [(DeletedField, 1), (DeletedField, False), (LevelField, True), (LevelField, 99)]

for model, value in wrong:
    try:
        model(value=value)
    except ValidationError:
        continue

    raise AssertionError(f"{model} was made with {value!r}")

# The errors of both checks have a type and a message, and can be written as
# JSON: alone, in a union and in a model.
refused: list[tuple[Any, object, str, str]] = [
    (Deleted, 1, "only_bool", "The value must be a boolean"),
    (Level, True, "not_bool", "The value must not be a boolean"),
    (FalseOrInteger, "x", "only_bool", "The value must be a boolean"),
    (load("LevelUnion"), True, "not_bool", "The value must not be a boolean"),
    (DeletedField, {"value": 1}, "only_bool", "The value must be a boolean"),
    (LevelField, {"value": True}, "not_bool", "The value must not be a boolean"),
]

for type_, value, error_type, message in refused:
    try:
        TypeAdapter(type_).validate_python(value)
    except ValidationError as error:
        errors = json.loads(json.dumps(error.errors()))
        assert (error_type, message) in [(item["type"], item["msg"]) for item in errors], (type_, errors)
        assert error_type in error.json(), (type_, error.json())
    else:
        raise AssertionError(f"{type_} accepted {value!r}")

# Models with the names that a module with an enum imports.
named = NamedAsImports(
    flag=True,
    level=1,
    first=Annotated_(flag=True, level=1),
    second=Literal_(flag=True, level=1),
    third=NotBool_(flag=True, level=1),
    fourth=OnlyBool_(flag=True, level=1),
)
accepts(NamedAsImports, named.model_dump(), named, named.model_dump_json())
refuses(NamedAsImports, {**named.model_dump(), "flag": 1}, {**named.model_dump(), "level": True})

# The second limit, the order of unions in Python's cache (#212). Python sees
# the same members in another order as equal, so the union that is made
# first gives its order to the other. Each order runs in a process of its
# own. These results are as they are today, and #212 changes them.
MADE_IN_ORDER = """
import json, sys
from importlib import import_module
from pydantic import TypeAdapter
sys.path.insert(0, sys.argv[1])
for path in sys.argv[3:]:
    module, name = path.split(":")
    adapter = TypeAdapter(getattr(import_module(module), name))
    print(adapter.dump_json(adapter.validate_json(sys.argv[2])).decode())
"""


def made_in_order(value: str, *paths: str) -> list[str]:
    """Makes a `TypeAdapter` of each type in this order, in a new process, and gives the JSON that each writes for `value`."""
    command = [sys.executable, "-c", MADE_IN_ORDER, sys.argv[1], value, *paths]
    done = subprocess.run(command, capture_output=True, text=True, check=True)

    return done.stdout.split()


INTEGER_FIRST = "models.types.integer_or_date_or_false:IntegerOrDateOrFalse"
DATE_FIRST = "models.types.date_or_integer_or_false:DateOrIntegerOrFalse"

# The README's example: `int | date | Annotated[Literal[False], OnlyBool]`
# keeps `86400.0` as a number, until the union with `date` first is made
# before it. Then each gets the order of the one made first.
assert made_in_order("86400.0", INTEGER_FIRST, DATE_FIRST) == ["86400", "86400"]
assert made_in_order("86400.0", DATE_FIRST, INTEGER_FIRST) == ['"1970-01-02"', '"1970-01-02"']

# An integer without `.0` does not change.
assert made_in_order("86400", DATE_FIRST, INTEGER_FIRST) == ["86400", "86400"]

print("ok")
