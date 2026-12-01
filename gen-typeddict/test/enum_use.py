"""Uses the enums of `toEnumDocument`, with values that pyright must refuse.

pyright must report one error on each line that ends with `# refused`, and
no other error. A `TypedDict` adds nothing when the program runs, so each
line runs. Run it with the folder that holds the `models` package on the path:
    python enum_use.py <folder>
"""

from __future__ import annotations

import sys

sys.path.insert(0, sys.argv[1])

from models.typed_dicts.deleted_field_typed_dict import DeletedFieldTypedDict  # noqa: E402
from models.typed_dicts.deleted_items_typed_dict import DeletedItemsTypedDict  # noqa: E402
from models.typed_dicts.deleted_keyed_typed_dict import DeletedKeyedTypedDict  # noqa: E402
from models.typed_dicts.deleted_typed_dict import DeletedTypedDict  # noqa: E402
from models.typed_dicts.flag_field_typed_dict import FlagFieldTypedDict  # noqa: E402
from models.typed_dicts.flag_keyed_typed_dict import FlagKeyedTypedDict  # noqa: E402
from models.typed_dicts.kept_keyed_typed_dict import KeptKeyedTypedDict  # noqa: E402
from models.typed_dicts.level_field_typed_dict import LevelFieldTypedDict  # noqa: E402
from models.typed_dicts.level_keyed_typed_dict import LevelKeyedTypedDict  # noqa: E402
from models.typed_dicts.level_typed_dict import LevelTypedDict  # noqa: E402
from models.typed_dicts.level_union_typed_dict import LevelUnionTypedDict  # noqa: E402
from models.typed_dicts.maybe_deleted_field_typed_dict import MaybeDeletedFieldTypedDict  # noqa: E402
from models.typed_dicts.maybe_level_keyed_typed_dict import MaybeLevelKeyedTypedDict  # noqa: E402
from models.typed_dicts.too_high_field_typed_dict import TooHighFieldTypedDict  # noqa: E402
from models.typed_dicts.whole_rate_keyed_typed_dict import WholeRateKeyedTypedDict  # noqa: E402

# The class form.
deleted: DeletedFieldTypedDict = {"value": True}
not_deleted: DeletedFieldTypedDict = {"value": False}  # refused
one_for_true: DeletedFieldTypedDict = {"value": 1}  # refused
level: LevelFieldTypedDict = {"value": 2}
other_level: LevelFieldTypedDict = {"value": 99}  # refused
true_for_one: LevelFieldTypedDict = {"value": True}  # refused
float_for_one: LevelFieldTypedDict = {"value": 1.0}  # refused
maybe_deleted: MaybeDeletedFieldTypedDict = {"value": None}
maybe_not_deleted: MaybeDeletedFieldTypedDict = {"value": False}  # refused

# The functional form.
keyed_deleted: DeletedKeyedTypedDict = {"x-value": True}
keyed_not_deleted: DeletedKeyedTypedDict = {"x-value": False}  # refused
keyed_one_for_true: DeletedKeyedTypedDict = {"x-value": 1}  # refused
keyed_kept: KeptKeyedTypedDict = {"x-value": False}
keyed_not_kept: KeptKeyedTypedDict = {"x-value": True}  # refused
keyed_level: LevelKeyedTypedDict = {"x-value": 1}
keyed_other_level: LevelKeyedTypedDict = {"x-value": 99}  # refused
keyed_true_for_one: LevelKeyedTypedDict = {"x-value": True}  # refused
keyed_maybe_level: MaybeLevelKeyedTypedDict = {"x-value": None}
keyed_maybe_zero: MaybeLevelKeyedTypedDict = {"x-value": 0}
keyed_maybe_other: MaybeLevelKeyedTypedDict = {"x-value": 2}  # refused

# An alias, an array and a union.
alias_deleted: DeletedTypedDict = True
alias_not_deleted: DeletedTypedDict = False  # refused
alias_level: LevelTypedDict = 1
alias_other_level: LevelTypedDict = 3  # refused
all_deleted: DeletedItemsTypedDict = [True, True]
some_deleted: DeletedItemsTypedDict = [False]  # refused
level_or_text: LevelUnionTypedDict = "text"
other_level_or_text: LevelUnionTypedDict = 99  # refused

# The rows that stay as they were.
flags: list[FlagFieldTypedDict] = [{"value": True}, {"value": False}]
keyed_flags: list[FlagKeyedTypedDict] = [{"x-value": True}, {"x-value": False}]
too_high: TooHighFieldTypedDict = {"value": 99}
whole_rate: WholeRateKeyedTypedDict = {"x-value": 1.5}

print("ok")
