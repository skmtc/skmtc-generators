"""Gives valid and invalid values to the models of `toEnumDocument`.

The README says what pydantic accepts for each enum. Run it with the folder
that holds the `models` package on the path:
    python enum_check.py <folder>
"""

from __future__ import annotations

import sys
from typing import Any

from pydantic import TypeAdapter, ValidationError

sys.path.insert(0, sys.argv[1])

from models.types.bad_flag import BadFlag  # noqa: E402
from models.types.boolean_or_level import BooleanOrLevel  # noqa: E402
from models.types.deleted import Deleted  # noqa: E402
from models.types.deleted_field import DeletedField  # noqa: E402
from models.types.deleted_items import DeletedItems  # noqa: E402
from models.types.deleted_keyed import DeletedKeyed  # noqa: E402
from models.types.deleted_union import DeletedUnion  # noqa: E402
from models.types.false_or_integer import FalseOrInteger  # noqa: E402
from models.types.flag import Flag  # noqa: E402
from models.types.highest import Highest  # noqa: E402
from models.types.integer_or_false import IntegerOrFalse  # noqa: E402
from models.types.kept import Kept  # noqa: E402
from models.types.level import Level  # noqa: E402
from models.types.level_field import LevelField  # noqa: E402
from models.types.level_items import LevelItems  # noqa: E402
from models.types.level_or_boolean import LevelOrBoolean  # noqa: E402
from models.types.lowest import Lowest  # noqa: E402
from models.types.maybe_deleted import MaybeDeleted  # noqa: E402
from models.types.maybe_flag import MaybeFlag  # noqa: E402
from models.types.maybe_level import MaybeLevel  # noqa: E402
from models.types.null_not_listed import NullNotListed  # noqa: E402
from models.types.one_or_true import OneOrTrue  # noqa: E402
from models.types.too_high import TooHigh  # noqa: E402
from models.types.true_or_number import TrueOrNumber  # noqa: E402
from models.types.whole_rate import WholeRate  # noqa: E402
from models.types.zero import Zero  # noqa: E402


def accepts(type_: Any, value: object, result: object, json: str) -> None:
    """Lax and strict mode give `result`, of its own type, and its JSON is `json`."""
    adapter: TypeAdapter[Any] = TypeAdapter(type_)

    for strict in (False, True):
        actual = adapter.validate_python(value, strict=strict)
        # `True == 1` in Python, so the types are compared too.
        assert actual == result and type(actual) is type(result), (type_, value, strict, actual)
        assert adapter.dump_json(actual).decode() == json, (type_, value, strict, actual)


def refuses(type_: Any, *values: object) -> None:
    adapter: TypeAdapter[Any] = TypeAdapter(type_)

    for value in values:
        for strict in (False, True):
            try:
                adapter.validate_python(value, strict=strict)
            except ValidationError:
                continue

            raise AssertionError(f"{type_} accepted {value!r} (strict={strict})")


def lax(type_: Any, value: object) -> object:
    return TypeAdapter(type_).validate_python(value)


# A boolean enum of one value. `1` and `1.0` are equal to `True` in Python.
accepts(Deleted, True, True, "true")
accepts(Deleted, 1, True, "true")
accepts(Deleted, 1.0, True, "true")
refuses(Deleted, False, 0, 99, "1", "true", None)

accepts(Kept, False, False, "false")
accepts(Kept, 0, False, "false")
accepts(Kept, 0.0, False, "false")
refuses(Kept, True, 1, "0", "false", None)

# An integer enum. `True` and `1.0` are equal to `1` in Python.
accepts(Level, 1, 1, "1")
accepts(Level, 2, 2, "2")
accepts(Level, True, 1, "1")
accepts(Level, 1.0, 1, "1")
refuses(Level, False, 0, 3, 99, 1.5, "1", "true", None)

accepts(Zero, 0, 0, "0")
accepts(Zero, False, 0, "0")
refuses(Zero, 1, True, "0", None)

# The first and the last safe integer.
accepts(Highest, 9007199254740991, 9007199254740991, "9007199254740991")
accepts(Lowest, -9007199254740991, -9007199254740991, "-9007199254740991")
refuses(Highest, 9007199254740990, 9007199254740992)
refuses(Lowest, -9007199254740990, -9007199254740992)

# A union keeps both members, and the first equal one gives the value.
accepts(OneOrTrue, 1, 1, "1")
accepts(OneOrTrue, True, 1, "1")
accepts(OneOrTrue, 1.0, 1, "1")
refuses(OneOrTrue, False, 0, 2, "1", "true")

# The trap: a `Literal` that comes first takes an equal value of the next
# member, and the JSON changes. A `Literal` that comes last does not.
accepts(FalseOrInteger, 0, False, "false")
accepts(FalseOrInteger, 5, 5, "5")
accepts(IntegerOrFalse, 0, 0, "0")
accepts(IntegerOrFalse, False, False, "false")
accepts(TrueOrNumber, 1.0, True, "true")
accepts(LevelOrBoolean, True, 1, "1")
accepts(LevelOrBoolean, False, False, "false")
accepts(BooleanOrLevel, True, True, "true")
accepts(BooleanOrLevel, 1, 1, "1")

# `null`, in the list and beside it.
accepts(MaybeDeleted, None, None, "null")
accepts(MaybeDeleted, True, True, "true")
refuses(MaybeDeleted, False, "true")
accepts(MaybeLevel, None, None, "null")
accepts(MaybeLevel, 0, 0, "0")
refuses(MaybeLevel, 2, "0")
accepts(NullNotListed, None, None, "null")
refuses(NullNotListed, 2, "1")
accepts(MaybeFlag, None, None, "null")
accepts(MaybeFlag, False, False, "false")

# The rows that stay as they were: no value is refused for the enum, and
# pydantic still reads text.
assert lax(Flag, "true") is True and lax(Flag, False) is False
assert lax(BadFlag, "true") is True and lax(BadFlag, False) is False
assert lax(TooHigh, "1") == 1 and lax(TooHigh, 9007199254740993) == 9007199254740993
assert lax(WholeRate, 1.5) == 1.5 and lax(WholeRate, "1") == 1.0

# Each place of a schema: a field, a field with an alias, an array and a union.
assert DeletedField(value=True).model_dump_json() == '{"value":true}'
assert DeletedField.model_validate({"value": 1}).model_dump_json() == '{"value":true}'
assert DeletedKeyed(x_value=True).model_dump_json(by_alias=True) == '{"x-value":true}'
assert LevelField.model_validate({"value": True}).model_dump_json() == '{"value":1}'
refuses(DeletedField, {"value": False}, {"value": "true"})
refuses(DeletedKeyed, {"x-value": False})
refuses(LevelField, {"value": 99}, {"value": "1"})
refuses(DeletedItems, [True, False])
refuses(LevelItems, [1, 99])
refuses(DeletedUnion, False)
accepts(DeletedUnion, "true", "true", '"true"')

print("ok")
