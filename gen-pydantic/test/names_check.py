"""Loads the models of `test-support/documents/names.pydantic.ts`, where the Python name of one field is the key of another.

For each model it reads a JSON object with the keys of the wire, checks which
field got each value, and checks the JSON that the model writes. Each pair of
models has the same properties in both orders, and must give the same result.

Run it with the folder that holds the `models` package on the path:
    python names_check.py <folder>
"""

from __future__ import annotations

import json
import sys
from datetime import date
from typing import Any

sys.path.insert(0, sys.argv[1])

from models.types.day_first import DayFirst  # noqa: E402
from models.types.day_second import DaySecond  # noqa: E402
from models.types.ld_first import LdFirst  # noqa: E402
from models.types.ld_second import LdSecond  # noqa: E402
from models.types.model_first import ModelFirst  # noqa: E402
from models.types.model_second import ModelSecond  # noqa: E402
from models.types.numbered import Numbered  # noqa: E402
from models.types.odd import Odd  # noqa: E402
from models.types.parent import Parent  # noqa: E402
from models.types.plain import Plain  # noqa: E402
from models.types.three import Three  # noqa: E402
from models.types.user_first import UserFirst  # noqa: E402
from models.types.user_second import UserSecond  # noqa: E402


def read(model: Any, wire: dict[str, Any], fields: dict[str, Any]) -> None:
    """Reads `wire`, from a dict and from JSON. Only `fields` are set, and the model writes `wire` again."""
    for result in (model.model_validate(wire), model.model_validate_json(json.dumps(wire))):
        assert result.model_dump(exclude_unset=True) == fields, (model.__name__, wire, result)
        assert not result.model_extra, (model.__name__, wire, result.model_extra)
        assert json.loads(result.model_dump_json(by_alias=True, exclude_unset=True)) == wire, (model.__name__, wire, result)


def check_pairs() -> None:
    for ld in (LdFirst, LdSecond):
        # The response `{"id": "7"}` fills one field, and is written as it came.
        read(ld, {"id": "7"}, {"id": "7"})
        read(ld, {"@id": "k"}, {"id_2": "k"})
        read(ld, {"@id": "k", "id": "7"}, {"id_2": "k", "id": "7"})

    for user in (UserFirst, UserSecond):
        # The valid response `{"user_id": 5}` is an integer, and not the text of `userId`.
        read(user, {"user_id": 5}, {"user_id": 5})
        read(user, {"userId": "a"}, {"user_id_2": "a"})
        read(user, {"userId": "a", "user_id": 5}, {"user_id_2": "a", "user_id": 5})

    for day in (DayFirst, DaySecond):
        read(day, {"date": "2026-01-02", "date_": "text"}, {"date__2": date(2026, 1, 2), "date_": "text"})
        read(day, {"date_": "text"}, {"date_": "text"})
        read(day, {"date": "2026-01-02"}, {"date__2": date(2026, 1, 2)})

    for model in (ModelFirst, ModelSecond):
        read(model, {"model_x": "a", "model_x_": 1}, {"model_x__2": "a", "model_x_": 1})
        read(model, {"model_x_": 1}, {"model_x_": 1})
        read(model, {"model_x": "a"}, {"model_x__2": "a"})


def check_more() -> None:
    # Three keys that give one name.
    read(Three, {"user-id": "a", "userId": 2, "user_id": True}, {"user_id_2": "a", "user_id_3": 2, "user_id": True})
    read(Three, {"user_id": False}, {"user_id": False})
    read(Three, {"userId": 2}, {"user_id_3": 2})

    # The number that a second name would get is a key too.
    read(Numbered, {"@id": "a", "id": "b", "id_2": 3}, {"id_3": "a", "id": "b", "id_2": 3})
    read(Numbered, {"id_2": 3}, {"id_2": 3})

    # An empty key, beside the key that is the name it would get.
    read(Odd, {"": "a", "field_": 2}, {"field__2": "a", "field": 2})
    read(Odd, {"field_": 2}, {"field": 2})

    # A nested model and a list of one.
    parent = Parent.model_validate({"child": {"id": "7"}, "children": [{"user_id": 5}, {"userId": "a"}]})
    assert parent.child is not None and parent.child.id == "7" and parent.child.id_2 is None
    assert parent.children is not None
    assert parent.children[0].user_id == 5 and parent.children[0].user_id_2 is None
    assert parent.children[1].user_id is None and parent.children[1].user_id_2 == "a"
    assert json.loads(parent.model_dump_json(by_alias=True, exclude_unset=True)) == {
        "child": {"id": "7"},
        "children": [{"user_id": 5}, {"userId": "a"}],
    }

    # With no clash, each name is that of 0.3.0.
    read(Plain, {"shipTo": "a", "+1": "b", "-1": "c", "id": "d"}, {"ship_to": "a", "field_1": "b", "field_1_2": "c", "id": "d"})


def check_constructors() -> None:
    """Code makes a model with the Python names. pyright reads this file too, and must accept each call."""
    for ld in (LdFirst(id="x"), LdSecond(id="x")):
        # One key is sent, and not two.
        assert json.loads(ld.model_dump_json(by_alias=True, exclude_unset=True)) == {"id": "x"}

    for ld in (LdFirst(id_2="k"), LdSecond(id_2="k")):
        assert json.loads(ld.model_dump_json(by_alias=True, exclude_unset=True)) == {"@id": "k"}

    user = UserFirst(user_id=5, user_id_2="a")
    assert json.loads(user.model_dump_json(by_alias=True, exclude_unset=True)) == {"userId": "a", "user_id": 5}

    day = DaySecond(date_="text", date__2=date(2026, 1, 2))
    assert json.loads(day.model_dump_json(by_alias=True, exclude_unset=True)) == {"date_": "text", "date": "2026-01-02"}

    three = Three(user_id=True, user_id_2="a", user_id_3=2)
    assert json.loads(three.model_dump_json(by_alias=True, exclude_unset=True)) == {"user-id": "a", "userId": 2, "user_id": True}


check_pairs()
check_more()
check_constructors()
print("ok")
