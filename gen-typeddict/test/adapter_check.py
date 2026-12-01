"""Reads the enums of `toEnumDocument` with pydantic's `TypeAdapter`.

A `TypedDict` has no checks of its own. The README says what a `TypeAdapter`
does with equal values. Run it with the folder that holds the `models`
package on the path:
    python adapter_check.py <folder>
"""

from __future__ import annotations

import json
import subprocess
import sys
from typing import Any

from pydantic import TypeAdapter, ValidationError

sys.path.insert(0, sys.argv[1])

from models.typed_dicts.binary_or_boolean_typed_dict import BinaryOrBooleanTypedDict  # noqa: E402
from models.typed_dicts.binary_or_integer_or_number_typed_dict import BinaryOrIntegerOrNumberTypedDict  # noqa: E402
from models.typed_dicts.number_or_integer_or_binary_typed_dict import NumberOrIntegerOrBinaryTypedDict  # noqa: E402
from models.typed_dicts.binary_or_number_reversed_typed_dict import BinaryOrNumberReversedTypedDict  # noqa: E402
from models.typed_dicts.binary_or_number_typed_dict import BinaryOrNumberTypedDict  # noqa: E402
from models.typed_dicts.deleted_field_typed_dict import DeletedFieldTypedDict  # noqa: E402
from models.typed_dicts.deleted_typed_dict import DeletedTypedDict  # noqa: E402
from models.typed_dicts.false_or_integer_reversed_typed_dict import FalseOrIntegerReversedTypedDict  # noqa: E402
from models.typed_dicts.false_or_integer_typed_dict import FalseOrIntegerTypedDict  # noqa: E402
from models.typed_dicts.false_or_number_reversed_typed_dict import FalseOrNumberReversedTypedDict  # noqa: E402
from models.typed_dicts.level_typed_dict import LevelTypedDict  # noqa: E402
from models.typed_dicts.one_or_true_reversed_typed_dict import OneOrTrueReversedTypedDict  # noqa: E402
from models.typed_dicts.one_or_true_typed_dict import OneOrTrueTypedDict  # noqa: E402


def gives(type_: Any, value: object, result: object, strict: tuple[bool, ...] = (False, True)) -> None:
    """Python and JSON give `result`, of its own type, in lax and in strict mode."""
    adapter: TypeAdapter[Any] = TypeAdapter(type_)

    for is_strict in strict:
        for actual in (
            adapter.validate_python(value, strict=is_strict),
            adapter.validate_json(json.dumps(value), strict=is_strict),
        ):
            assert actual == result and type(actual) is type(result), (type_, value, is_strict, actual)


def refuses(type_: Any, value: object, strict: bool) -> None:
    try:
        actual = TypeAdapter(type_).validate_python(value, strict=strict)
    except ValidationError:
        return

    raise AssertionError(f"{type_} gave {actual!r} for {value!r} (strict={strict})")


# Equal values are the same, also in strict mode. A value outside the enum, and text, are refused.
gives(DeletedTypedDict, 1, True)
gives(LevelTypedDict, True, 1)
gives(LevelTypedDict, 1.0, 1)

for strict in (False, True):
    for value in (False, "true"):
        refuses(DeletedTypedDict, value, strict)

    for value in (99, "1"):
        refuses(LevelTypedDict, value, strict)

# A strict `bool` refuses `1`, and a strict `int` refuses `True` and `1.0`.
refuses(bool, 1, True)
refuses(int, True, True)
refuses(int, 1.0, True)

# The same for the key of a `TypedDict`.
read = TypeAdapter(DeletedFieldTypedDict).validate_python({"value": 1})
assert read["value"] is True, read

# In a union, a valid value of the other member changes.
gives(FalseOrIntegerTypedDict, 0, False)
gives(BinaryOrBooleanTypedDict, True, 1)

# With the enum last, an `int` keeps `0`, and `false` stays `false`. `0.0` still changes.
gives(FalseOrIntegerReversedTypedDict, 0, 0)
gives(FalseOrIntegerReversedTypedDict, False, False)
gives(FalseOrIntegerReversedTypedDict, 0.0, False)

# The order does not help for a `float`: `0` changes.
gives(FalseOrNumberReversedTypedDict, 0, False)

# It does not help when both members are enums with equal values: the first one takes both values.
gives(OneOrTrueTypedDict, 1, 1)
gives(OneOrTrueTypedDict, True, 1)
gives(OneOrTrueReversedTypedDict, True, True)
gives(OneOrTrueReversedTypedDict, 1, True)

# In lax mode, another member can convert a value that the document does not allow.
gives(FalseOrIntegerTypedDict, True, 1, strict=(False,))
refuses(FalseOrIntegerTypedDict, True, strict=True)

# An integer that only the `number` member allows becomes a `float`, as with
# each `number`, and a large one loses digits. The JSON text is compared:
# `5 == 5.0` in Python.
for only_number in (BinaryOrNumberTypedDict, BinaryOrNumberReversedTypedDict):
    adapter: TypeAdapter[Any] = TypeAdapter(only_number)

    for value, written in ((5, b"5.0"), (12345678901234567, b"1.2345678901234568e+16")):
        actual = adapter.validate_json(json.dumps(value))
        assert type(actual) is float and adapter.dump_json(actual) == written, (only_number, value, actual)

# The advice: a plain integer member keeps each integer exact.
for advised in (BinaryOrIntegerOrNumberTypedDict, NumberOrIntegerOrBinaryTypedDict):
    adapter = TypeAdapter(advised)

    for value in (5, 12345678901234567):
        actual = adapter.validate_json(json.dumps(value))
        assert type(actual) is int and adapter.dump_json(actual) == str(value).encode(), (advised, value, actual)

# The order of unions in Python's cache (#212). Python sees the same members
# in another order as equal, so the union that is made first gives its order
# to the other. Each order runs in a process of its own. These results are as
# they are today, and #212 changes them.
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


ENUM_LAST = "models.typed_dicts.maybe_integer_or_false_typed_dict:MaybeIntegerOrFalseTypedDict"
ENUM_FIRST = "models.typed_dicts.maybe_false_or_integer_typed_dict:MaybeFalseOrIntegerTypedDict"

# The README's example: the advice, `int | Literal[False] | None`, keeps `0`,
# until `Literal[False] | int | None` is made before it. Then each gets the
# order of the one made first.
assert made_in_order("0", ENUM_LAST, ENUM_FIRST) == ["0", "0"]
assert made_in_order("0", ENUM_FIRST, ENUM_LAST) == ["false", "false"]

print("ok")
