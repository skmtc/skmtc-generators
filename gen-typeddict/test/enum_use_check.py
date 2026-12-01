"""Gives the models of `scalarEnumDocument` valid and invalid values.

A `TypedDict` adds nothing when the program runs, so the check is the type
checker's: pyright reads this file with the generated package. It must accept
each line with no comment, and refuse each line with an `ignore`.

Run it with the folder that holds the `models` package on the path:
    python enum_use_check.py <folder>
"""

# Each `ignore` below must be needed: pyright fails this file when one is not.
# So the number of lines that pyright refuses is exact: 17.
# pyright: reportUnnecessaryTypeIgnoreComment=error

from __future__ import annotations

import sys

from pydantic import TypeAdapter

sys.path.insert(0, sys.argv[1])

from models.typed_dicts.account_typed_dict import AccountTypedDict  # noqa: E402
from models.typed_dicts.any_boolean_typed_dict import AnyBooleanTypedDict  # noqa: E402
from models.typed_dicts.deleted_typed_dict import DeletedTypedDict  # noqa: E402
from models.typed_dicts.gone_typed_dict import GoneTypedDict  # noqa: E402
from models.typed_dicts.kept_typed_dict import KeptTypedDict  # noqa: E402
from models.typed_dicts.level_typed_dict import LevelTypedDict  # noqa: E402
from models.typed_dicts.nullable_any_boolean_typed_dict import NullableAnyBooleanTypedDict  # noqa: E402
from models.typed_dicts.nullable_deleted_typed_dict import NullableDeletedTypedDict  # noqa: E402
from models.typed_dicts.nullable_level_typed_dict import NullableLevelTypedDict  # noqa: E402
from models.typed_dicts.party_typed_dict import PartyTypedDict  # noqa: E402
from models.typed_dicts.ratio_typed_dict import RatioTypedDict  # noqa: E402
from models.typed_dicts.removed_typed_dict import RemovedTypedDict  # noqa: E402
from models.typed_dicts.safe_edge_typed_dict import SafeEdgeTypedDict  # noqa: E402
from models.typed_dicts.single_typed_dict import SingleTypedDict  # noqa: E402
from models.typed_dicts.unsafe_typed_dict import UnsafeTypedDict  # noqa: E402
from models.typed_dicts.untyped_typed_dict import UntypedTypedDict  # noqa: E402

# Valid values: pyright accepts each one.
deleted: DeletedTypedDict = True
kept: KeptTypedDict = False
untyped: UntypedTypedDict = True
level: LevelTypedDict = 3
single: SingleTypedDict = 7
edge: SafeEdgeTypedDict = -9007199254740991
nullable_deleted: NullableDeletedTypedDict = None
nullable_level: NullableLevelTypedDict = 2

# The rows that stay a plain type take each value of that type.
any_boolean: AnyBooleanTypedDict = False
nullable_any_boolean: NullableAnyBooleanTypedDict = None
unsafe: UnsafeTypedDict = 5
removed: RemovedTypedDict = 7
ratio: RatioTypedDict = 7.25

account: AccountTypedDict = {"deleted": False, "level": 1, "levels": [1, 2], "flag": 7, "count": 0.5}
gone: GoneTypedDict = {"id": "a", "deleted": True}
party: PartyTypedDict = {"id": "a", "deleted": False}

# Values outside the enum, and equal values of another type: pyright refuses each one.
wrong_1: DeletedTypedDict = False  # pyright: ignore[reportAssignmentType]
wrong_2: DeletedTypedDict = 1  # pyright: ignore[reportAssignmentType]
wrong_3: DeletedTypedDict = None  # pyright: ignore[reportAssignmentType]
wrong_4: KeptTypedDict = True  # pyright: ignore[reportAssignmentType]
wrong_5: KeptTypedDict = 0  # pyright: ignore[reportAssignmentType]
wrong_6: UntypedTypedDict = False  # pyright: ignore[reportAssignmentType]
wrong_7: LevelTypedDict = 4  # pyright: ignore[reportAssignmentType]
wrong_8: LevelTypedDict = True  # pyright: ignore[reportAssignmentType]
wrong_9: LevelTypedDict = None  # pyright: ignore[reportAssignmentType]
wrong_10: SafeEdgeTypedDict = 9007199254740992  # pyright: ignore[reportAssignmentType]
wrong_11: NullableDeletedTypedDict = False  # pyright: ignore[reportAssignmentType]
wrong_12: NullableLevelTypedDict = 3  # pyright: ignore[reportAssignmentType]
wrong_13: AccountTypedDict = {"deleted": True, "level": 1}  # pyright: ignore[reportAssignmentType]
wrong_14: AccountTypedDict = {"deleted": False, "level": 4}  # pyright: ignore[reportAssignmentType]
wrong_15: AccountTypedDict = {"deleted": False, "level": 1, "levels": [3]}  # pyright: ignore[reportAssignmentType]
wrong_16: GoneTypedDict = {"id": "a", "deleted": False}  # pyright: ignore[reportAssignmentType]
wrong_17: SingleTypedDict = 1  # pyright: ignore[reportAssignmentType]

# What the README says about pydantic: a `TypeAdapter` of these types takes equal values
# of another type, because a `TypedDict` has no check of its own.
assert TypeAdapter(DeletedTypedDict).validate_python(1) is True
assert TypeAdapter(LevelTypedDict).validate_python(True) == 1
assert TypeAdapter(float | KeptTypedDict).validate_python(0) is False

# What "Changed in 0.2.0" says: a `TypeAdapter` of a model reads these values in a new way.
read = TypeAdapter(AccountTypedDict).validate_python({"deleted": False, "level": 1, "flag": 0, "count": 5})
assert read.get("flag") is False and type(read.get("count")) is float, read

print("ok")
