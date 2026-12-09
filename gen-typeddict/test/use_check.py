"""Makes a value of each model of the fixture, and reads a key of it.

A `TypedDict` adds nothing when the program runs, so the check is the type
checker's: pyright reads this file with the generated package. It also runs,
with the folder that holds the `models` package on the path:
    python use_check.py <folder>
"""

from __future__ import annotations

import json
import sys
from typing import Literal, NotRequired, get_type_hints

sys.path.insert(0, sys.argv[1])

from models.typed_dicts.address_typed_dict import AddressTypedDict  # noqa: E402
from models.typed_dicts.category_typed_dict import CategoryTypedDict  # noqa: E402
from models.typed_dicts.employee_typed_dict import EmployeeTypedDict  # noqa: E402
from models.typed_dicts.keyworded_typed_dict import KeywordedTypedDict  # noqa: E402
from models.typed_dicts.left_typed_dict import LeftTypedDict  # noqa: E402
from models.typed_dicts.level_typed_dict import LevelTypedDict  # noqa: E402
from models.typed_dicts.anything_typed_dict import AnythingTypedDict  # noqa: E402
from models.typed_dicts.metadata_typed_dict import MetadataTypedDict  # noqa: E402
from models.typed_dicts.mongo_typed_dict import MongoTypedDict  # noqa: E402
from models.typed_dicts.node_properties_meta_typed_dict import NodePropertiesMetaTypedDict  # noqa: E402
from models.typed_dicts.node_properties_x_kinditfrm8_typed_dict import NodePropertiesXKinditfrm8TypedDict  # noqa: E402
from models.typed_dicts.node_typed_dict import NodeTypedDict  # noqa: E402
from models.typed_dicts.order_properties_gift_typed_dict import OrderPropertiesGiftTypedDict  # noqa: E402
from models.typed_dicts.order_typed_dict import OrderTypedDict  # noqa: E402
from models.typed_dicts.order_item_typed_dict import OrderItemTypedDict  # noqa: E402
from models.typed_dicts.order_status_typed_dict import OrderStatusTypedDict  # noqa: E402
from models.typed_dicts.owner_typed_dict import OwnerTypedDict  # noqa: E402
from models.typed_dicts.pet_typed_dict import PetTypedDict  # noqa: E402
from models.typed_dicts.reactions_typed_dict import ReactionsTypedDict  # noqa: E402
from models.typed_dicts.right_typed_dict import RightTypedDict  # noqa: E402
from models.typed_dicts.shape_typed_dict import ShapeTypedDict  # noqa: E402
from models.typed_dicts.team_typed_dict import TeamTypedDict  # noqa: E402
from models.typed_dicts.typed_typed_dict import TypedTypedDict  # noqa: E402
from models.typed_dicts.user_typed_dict import UserTypedDict  # noqa: E402


def main() -> None:
    address: AddressTypedDict = {"line1": "1 Main St", "city": "Leeds"}
    item: OrderItemTypedDict = {"sku": "a-1", "quantity": 2}
    status: OrderStatusTypedDict = "shipped"
    gift: OrderPropertiesGiftTypedDict = {"wrap": True}

    # The keys are the keys of the wire, and a key that is not required can be absent.
    order: OrderTypedDict = {
        "id": "o_1",
        "status": status,
        "items": [item],
        "reference": None,
        "shippingAddress": address,
        "gift": gift,
    }
    assert order["items"][0]["quantity"] == 2 and order["status"] == "shipped"
    assert order.get("shippingAddress", address)["city"] == "Leeds"
    assert "notes" not in order and order["reference"] is None

    # The value of `json.loads` is a dict with these keys: a date stays a string.
    loaded: OrderTypedDict = json.loads('{"id": "o_2", "status": "pending", "items": [], "reference": "r", "placedAt": "2026-01-02T03:04:05Z"}')
    assert loaded.get("placedAt", "").startswith("2026")

    # The functional form: a key that is not a Python name, a keyword, and a key that a class body changes.
    reactions: ReactionsTypedDict = {"+1": 3, "first-name": "Ada"}
    keyworded: KeywordedTypedDict = {"class": "a"}
    mongo: MongoTypedDict = {"__v": 1, "__typename": "Doc"}
    assert reactions["+1"] == 3 and keyworded.get("class") == "a" and mongo["__v"] == 1
    # The trap: in a class body Python stores `__v` as `_MongoTypedDict__v`.
    assert set(MongoTypedDict.__annotations__) == {"__v", "__typename"}

    # The functional form knows its required keys when it is made, with each type as a string.
    assert ReactionsTypedDict.__required_keys__ == {"+1"}
    assert ReactionsTypedDict.__optional_keys__ == {"first-name", "total"}
    assert NodeTypedDict.__required_keys__ == {"x-kind"} and NodePropertiesMetaTypedDict.__required_keys__ == {"x-y"}

    # Each string is a type that `typing` can read: a model that refers to itself, an alias of a Literal and a union.
    node_hints = get_type_hints(NodeTypedDict, include_extras=True)
    assert node_hints["x-kind"] is NodePropertiesXKinditfrm8TypedDict
    assert NodePropertiesXKinditfrm8TypedDict.__value__ == Literal["leaf", "branch"]
    assert node_hints["parent"] == NotRequired[NodeTypedDict] and node_hints["children"] == NotRequired[list[NodeTypedDict]]
    assert get_type_hints(LeftTypedDict)["right-side"] is RightTypedDict
    assert get_type_hints(RightTypedDict, include_extras=True)["note"] == NotRequired[str | None]

    # The functional form that refers to itself, and a cycle of two.
    root: NodeTypedDict = {"x-kind": "branch", "children": [{"x-kind": "leaf"}]}
    meta: NodePropertiesMetaTypedDict = {"x-y": 2, "owner": root}
    root["meta"] = meta
    kind: Literal["leaf", "branch"] = root["x-kind"]
    right: RightTypedDict = {"note": None}
    left: LeftTypedDict = {"right-side": right}
    right["left-side"] = left
    assert kind == "branch" and root.get("meta", meta)["x-y"] == 2 and left["right-side"].get("note") is None

    # A key named as a type is a key of the class form, and the keys after it keep their types.
    typed: TypedTypedDict = {"list": ["a"], "int": 1, "names": ["n"], "count": 2, "object": {"k": 1}}
    first_name: str = typed.get("names", [""])[0]
    count: int = typed.get("count", 0) + typed["int"]
    assert typed["list"] == ["a"] and first_name == "n" and count == 3
    typed_hints = get_type_hints(TypedTypedDict)
    assert typed_hints["names"] == list[str] and typed_hints["count"] is int and typed_hints["list"] == list[str]

    levels: list[LevelTypedDict] = ["low", "high", None]
    anything: AnythingTypedDict = {"a": 1, "b": "two"}
    assert levels[2] is None and anything["a"] == 1

    user: UserTypedDict = {"name": "Ada"}
    owner: OwnerTypedDict = {"name": "Ada"}
    pet: PetTypedDict = {"owner": owner, "keeper": address}
    no_owner: PetTypedDict = {"owner": None, "keeper": None}
    assert user["name"] == "Ada" and pet["owner"] is not None and no_owner["owner"] is None

    # The class form: self-recursion, and a cycle of two models.
    category: CategoryTypedDict = {"name": "root", "children": [{"name": "leaf"}]}
    employee: EmployeeTypedDict = {"name": "Ada"}
    team: TeamTypedDict = {"members": [employee]}
    employee["team"] = team
    assert category.get("children", [])[0]["name"] == "leaf" and team["members"][0]["name"] == "Ada"

    metadata: MetadataTypedDict = {"color": "red"}
    shapes: list[ShapeTypedDict] = [address, metadata]
    assert metadata["color"] == "red" and len(shapes) == 2

    print("ok")


main()
