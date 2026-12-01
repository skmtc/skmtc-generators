"""Loads the models of `scalarEnumDocument` and gives them valid and invalid values.

It checks what pydantic does with a boolean or integer enum: in lax mode, in
strict mode, from JSON, and through the constructor of a model. It checks the
type of each result too, because Python sees `True`, `1` and `1.0` as equal.

Run it with the folder that holds the `models` package on the path:
    python enum_check.py <folder>
"""

# Each `ignore` below must be needed: pyright fails this file when one is not.
# pyright: reportUnnecessaryTypeIgnoreComment=error

from __future__ import annotations

import json
import sys
from datetime import date, datetime, timezone
from typing import Any, Literal

from pydantic import TypeAdapter, ValidationError

sys.path.insert(0, sys.argv[1])

from models._models import ExactBool, ExactInt  # noqa: E402
from models.types.account import Account  # noqa: E402
from models.types.any_boolean import AnyBoolean  # noqa: E402
from models.types.customer import Customer  # noqa: E402
from models.types.deleted import Deleted  # noqa: E402
from models.types.gone import Gone  # noqa: E402
from models.types.kept import Kept  # noqa: E402
from models.types.level import Level  # noqa: E402
from models.types.nullable_any_boolean import NullableAnyBoolean  # noqa: E402
from models.types.nullable_deleted import NullableDeleted  # noqa: E402
from models.types.nullable_level import NullableLevel  # noqa: E402
from models.types.offset import Offset  # noqa: E402
from models.types.party import Party  # noqa: E402
from models.types.ratio import Ratio  # noqa: E402
from models.types.removed import Removed  # noqa: E402
from models.types.safe_edge import SafeEdge  # noqa: E402
from models.types.single import Single  # noqa: E402
from models.types.unsafe import Unsafe  # noqa: E402
from models.types.untyped import Untyped  # noqa: E402

REFUSED = object()


def same(result: Any, want: Any) -> bool:
    """Equal, and of the same type: `1 == True` in Python."""
    return type(result) is type(want) and result == want


def read(annotation: Any, value: Any, mode: str) -> Any:
    """What pydantic gives for a value, or `REFUSED`."""
    adapter = TypeAdapter(annotation)

    try:
        if mode == "json":
            return adapter.validate_json(json.dumps(value))

        return adapter.validate_python(value, strict=mode == "strict")
    except ValidationError as error:
        # The errors can be written as JSON, for a log or an API error.
        json.dumps(error.errors(include_url=False))
        return REFUSED


def check(name: str, annotation: Any, cases: list[tuple[Any, Any]], modes: tuple[str, ...] = ("lax", "strict", "json")) -> None:
    for mode in modes:
        for value, want in cases:
            result = read(annotation, value, mode)
            assert same(result, want), (name, mode, value, "gave", result, "and not", want)


def check_enums() -> None:
    """Each value outside the enum is refused, and so is an equal value of another type."""
    check(
        "Deleted",
        Deleted,
        [(True, True), (False, REFUSED), (1, REFUSED), (1.0, REFUSED), (0, REFUSED), ("true", REFUSED), ("1", REFUSED), (None, REFUSED)],
    )
    check("Kept", Kept, [(False, False), (True, REFUSED), (0, REFUSED), (0.0, REFUSED), ("false", REFUSED), (None, REFUSED)])
    check("Untyped", Untyped, [(True, True), (False, REFUSED), (1, REFUSED)])
    check(
        "Level",
        Level,
        [(1, 1), (2, 2), (3, 3), (99, REFUSED), (0, REFUSED), (True, REFUSED), (False, REFUSED), ("1", REFUSED), (None, REFUSED), (1.5, REFUSED)],
    )
    # JSON has one number for `1` and `1.0`, so a whole float is the integer.
    check("Level, a whole float", Level, [(1.0, 1), (4.0, REFUSED)])
    check("Offset", Offset, [(-1, -1), (0, 0), (False, REFUSED), (1, REFUSED), (True, REFUSED)])
    check(
        "SafeEdge",
        SafeEdge,
        [(9007199254740991, 9007199254740991), (-9007199254740991, -9007199254740991), (9007199254740992, REFUSED)],
    )
    check("Single", Single, [(7, 7), (1, REFUSED), (True, REFUSED)])
    # The checks themselves let `None` through, for a `null` in the list.
    check("a null in the list", ExactBool[Literal[True, None]], [(True, True), (None, None), (False, REFUSED), (0, REFUSED)])
    check("a null in the list", ExactInt[Literal[1, None]], [(1, 1), (None, None), (2, REFUSED), (True, REFUSED)])
    check("NullableDeleted", NullableDeleted, [(True, True), (None, None), (False, REFUSED), (1, REFUSED), (0, REFUSED)])
    check("NullableLevel", NullableLevel, [(1, 1), (2, 2), (None, None), (3, REFUSED), (True, REFUSED), (0, REFUSED)])


def check_plain_types() -> None:
    """A row of the README that stays a plain type takes each value of that type."""
    check("AnyBoolean", AnyBoolean, [(True, True), (False, False)])
    check("NullableAnyBoolean", NullableAnyBoolean, [(True, True), (False, False), (None, None)])
    # An enum with a value that is not a safe integer, and one that the parser removed, are `int`.
    check("Unsafe", Unsafe, [(1, 1), (5, 5), (9007199254740992, 9007199254740992)])
    check("Removed", Removed, [(1, 1), (7, 7)])
    # A number has no `Literal`, so its enum limits nothing.
    check("Ratio", Ratio, [(0.5, 0.5), (1.0, 1.0), (7.25, 7.25)])
    # As before this change, pydantic turns text and a number into a `bool` or an `int` in lax mode.
    check("AnyBoolean, lax", AnyBoolean, [(1, True), ("true", True)], modes=("lax",))
    check("Unsafe, lax", Unsafe, [("7", 7)], modes=("lax",))


def check_models() -> None:
    """The fields of a model: through the constructor, from a dict and from JSON."""
    account = Account(deleted=False, level=2, levels=[1, 2, 1], flag=0, count=1)
    assert same(account.deleted, False) and same(account.level, 2) and account.levels == [1, 2, 1]
    assert json.loads(account.model_dump_json()) == {"deleted": False, "level": 2, "levels": [1, 2, 1], "flag": 0, "count": 1}

    refused: list[dict[str, Any]] = [
        {"deleted": True, "level": 1},
        {"deleted": 0, "level": 1},
        {"deleted": None, "level": 1},
        {"deleted": False, "level": 4},
        {"deleted": False, "level": True},
        {"deleted": False, "level": "1"},
        {"deleted": False, "level": 1, "levels": [1, 3]},
        {"deleted": False, "level": 1, "levels": [1, True]},
    ]

    for fields in refused:
        for make in (lambda: Account(**fields), lambda: Account.model_validate(fields), lambda: Account.model_validate_json(json.dumps(fields))):
            try:
                result = make()
            except ValidationError as error:
                json.dumps(error.errors(include_url=False))
            else:
                raise AssertionError((fields, "gave", result))

    # The message names the enum, and not a number.
    try:
        Gone(id="a", deleted=1)  # pyright: ignore[reportArgumentType]
    except ValidationError as error:
        assert error.errors()[0]["type"] == "exact_bool", error
        assert error.errors()[0]["msg"] == "Input should be a boolean of the enum", error
    else:
        raise AssertionError("1 passed as true")

    try:
        Account(deleted=False, level=True)  # pyright: ignore[reportArgumentType]
    except ValidationError as error:
        assert error.errors()[0]["type"] == "exact_int", error
        assert error.errors()[0]["msg"] == "Input should be an integer of the enum", error
    else:
        raise AssertionError("true passed as 1")


def check_unions() -> None:
    """No valid value of a union changes its type, with the members in either order."""
    flag: list[tuple[Any, Any]] = [(False, False), (0, 0), (1, 1), (7, 7), (-3, -3)]

    for name, annotation in (
        ("enum | int", ExactBool[Literal[False]] | int),
        ("int | enum", int | ExactBool[Literal[False]]),
    ):
        check(name, annotation, flag)

    for value, want in flag:
        account = Account(deleted=False, level=1, flag=value)
        assert same(account.flag, want), (value, account.flag)
        assert same(json.loads(account.model_dump_json())["flag"], want)
        assert same(Account.model_validate_json(json.dumps({"deleted": False, "level": 1, "flag": value})).flag, want)

    # A value that the document does not allow can pass when another member takes it.
    assert same(read(ExactBool[Literal[False]] | int, True, "lax"), 1)

    # A boolean enum beside a number: `0` stays a number. JSON writes `0` and `0.0` as one number.
    for annotation in (float | ExactBool[Literal[False]], ExactBool[Literal[False]] | float):
        check("enum and float", annotation, [(False, False), (0.0, 0.0), (1.5, 1.5)])
        assert same(read(annotation, 0, "lax"), 0.0) and same(read(annotation, 1, "lax"), 1.0)

    # An integer enum beside a boolean.
    for annotation in (ExactInt[Literal[0, 1]] | bool, bool | ExactInt[Literal[0, 1]]):
        check("int enum and bool", annotation, [(0, 0), (1, 1), (True, True), (False, False)])

    # An integer enum beside a number: an integer outside the enum is valid only as the number.
    count: list[tuple[Any, Any]] = [(0, 0), (1, 1), (0.5, 0.5), (2.5, 2.5), (5, 5.0)]

    for annotation in (ExactInt[Literal[0, 1]] | float, float | ExactInt[Literal[0, 1]]):
        check("int enum and float", annotation, count, modes=("lax", "json"))

    for value, want in count:
        assert same(Account(deleted=False, level=1, count=value).count, want)

    # A whole float that is in the enum is its integer, when the enum is before the number: JSON has
    # one number for `1` and `1.0`. With the number first, it stays a float.
    check("int enum | float, a whole float", ExactInt[Literal[0, 1]] | float, [(1.0, 1), (0.0, 0), (2.0, 2.0)])
    check("float | int enum, a whole float", float | ExactInt[Literal[0, 1]], [(1.0, 1.0), (0.0, 0.0)])

    # The same in a list, where the whole list goes to the member that takes each item.
    lists: Any = list[ExactInt[Literal[0, 1]]] | list[float]
    assert read(lists, [1, 5], "lax") == [1.0, 5.0] and same(read(lists, [1, 5], "lax")[0], 1.0)
    assert same(read(lists, [1, 0], "lax")[0], 1)

    # With a plain integer in the union too, that integer stays an integer, also a large one.
    for annotation in (ExactInt[Literal[0, 1]] | int | float, float | ExactInt[Literal[0, 1]] | int):
        check("int enum, int and float", annotation, [(0, 0), (5, 5), (12345678901234567, 12345678901234567), (0.5, 0.5)])

    # Without it, a large integer outside the enum loses digits, as in each `number`.
    assert same(read(ExactInt[Literal[0, 1]] | float, 12345678901234567, "lax"), 1.2345678901234568e16)
    assert same(read(float, 12345678901234567, "lax"), 1.2345678901234568e16)

    # What the README says about a whole float outside an integer enum: a member after the enum can
    # convert it. An integer with no `.0` does not change.
    moved = ExactInt[Literal[0]] | datetime | int
    assert same(read(moved, 1700000000, "lax"), 1700000000) and same(read(moved, 0, "lax"), 0)
    assert read(moved, 1700000000.0, "lax") == datetime(2023, 11, 14, 22, 13, 20, tzinfo=timezone.utc)
    # The plain integer before that member keeps it.
    assert same(read(ExactInt[Literal[0]] | int | datetime, 1700000000.0, "lax"), 1700000000)
    # A `date` and a `bool` take such a float in the same way.
    assert read(ExactInt[Literal[0]] | date | int, 86400.0, "lax") == date(1970, 1, 2)
    assert same(read(ExactInt[Literal[5]] | bool | int, 1.0, "lax"), True)
    assert same(read(ExactInt[Literal[5]] | int | bool, 1.0, "lax"), 1)

    # Two unions with the same members in another order stay two unions, in one process.
    # Python gives a union with a plain `Literal` the order of the first one that was made.
    int_first = ExactInt[Literal[0]] | int | date | None
    date_first = date | int | ExactInt[Literal[0]] | None
    int_again = ExactInt[Literal[0]] | int | date | None

    for annotation in (int_first, int_again):
        assert same(read(annotation, 86400.0, "lax"), 86400) and same(read(annotation, 0, "lax"), 0)

    assert read(date_first, 86400.0, "lax") == date(1970, 1, 2) and same(read(date_first, 0, "lax"), 0)

    # For comparison, with a string enum the second union gets the order of the first one.
    assert (date | int | Literal["none"]) is (int | date | Literal["none"])

    # What "Changed in 0.3.0" says about a whole float written with `.0`, with the result of 0.2.0
    # beside it: there, each enum was `bool` or `int`.
    for now, before, value, want_now, want_before in (
        (ExactBool[Literal[False]] | int, bool | int, 0.0, 0, False),
        (date | ExactInt[Literal[0, 1]], date | int, 0.0, 0, date(1970, 1, 1)),
        (ExactBool[Literal[False]] | date | int, bool | date | int, 0.0, date(1970, 1, 1), False),
        (ExactInt[Literal[0, 1]] | object, int | object, 1.0, 1, 1.0),
        (object | ExactInt[Literal[0, 1]], object | int, 1.0, 1, 1.0),
    ):
        assert same(read(now, value, "lax"), want_now), (now, read(now, value, "lax"))
        assert same(read(before, value, "lax"), want_before), (before, read(before, value, "lax"))

    # Two enums that are equal in Python stay two types.
    for annotation in (ExactInt[Literal[1]] | ExactBool[Literal[True]], ExactBool[Literal[True]] | ExactInt[Literal[1]]):
        check("1 and true", annotation, [(1, 1), (True, True), (0, REFUSED), (False, REFUSED)])

    # A union of models that differ in a boolean enum.
    parties: list[tuple[str, Any]] = [("Customer | Gone", Party), ("Gone | Customer", Gone | Customer)]

    for name, annotation in parties:
        adapter: TypeAdapter[Any] = TypeAdapter(annotation)

        for value, want in (
            ({"id": "a"}, Customer),
            ({"id": "a", "deleted": False}, Customer),
            ({"id": "a", "deleted": True}, Gone),
        ):
            for result in (adapter.validate_python(value), adapter.validate_json(json.dumps(value))):
                assert type(result) is want, (name, value, result)
                assert json.loads(result.model_dump_json(exclude_unset=True)) == value

        for value in ({"id": "a", "deleted": 1}, {"id": "a", "deleted": 0}, {"id": "a", "deleted": "true"}):
            assert read(annotation, value, "lax") is REFUSED, (name, value)


def check_json_schema() -> None:
    """What the README says about `model_json_schema()`: each enum is in `$defs`, with its values."""
    schema = Gone.model_json_schema()
    reference = schema["properties"]["deleted"]["$ref"].removeprefix("#/$defs/")
    assert schema["$defs"][reference] == {"const": True, "type": "boolean"}, schema


def check_why() -> None:
    """Why the output has `ExactBool` and `ExactInt`: what pydantic does with a plain `Literal`.

    If one of these lines fails, pydantic changed, and the two aliases may not be needed.
    """
    assert same(TypeAdapter(Literal[True]).validate_python(1), True)
    assert same(TypeAdapter(Literal[1, 2]).validate_python(True), 1)
    # In a union, a valid `0` becomes `False`.
    assert same(TypeAdapter(float | Literal[False]).validate_python(0), False)
    assert same(TypeAdapter(Literal[False] | int).validate_python(0), False) or same(TypeAdapter(int | Literal[False]).validate_python(False), 0)


def refused_by_pyright(account: Account) -> None:
    """A type checker reads each alias as its `Literal`. pyright must refuse each line with an `ignore`."""
    deleted: Deleted = True
    level: Level = 3
    nullable: NullableLevel = None
    account.deleted = False
    account.levels = [1, 2]

    wrong_value: Deleted = False  # pyright: ignore[reportAssignmentType]
    wrong_type: Deleted = 1  # pyright: ignore[reportAssignmentType]
    wrong_level: Level = 4  # pyright: ignore[reportAssignmentType]
    wrong_level_type: Level = True  # pyright: ignore[reportAssignmentType]
    wrong_null: Level = None  # pyright: ignore[reportAssignmentType]
    account.deleted = True  # pyright: ignore[reportAttributeAccessIssue]
    account.levels = [3]  # pyright: ignore[reportAttributeAccessIssue]
    Account(deleted=True, level=1)  # pyright: ignore[reportArgumentType]
    Account(deleted=False, level=4)  # pyright: ignore[reportArgumentType]

    print(deleted, level, nullable, wrong_value, wrong_type, wrong_level, wrong_level_type, wrong_null)


check_enums()
check_plain_types()
check_models()
check_unions()
check_json_schema()
check_why()
print("ok")
