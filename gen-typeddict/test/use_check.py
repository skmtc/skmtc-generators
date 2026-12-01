"""Makes a value of each model of the fixture, and reads a key of it.

A `TypedDict` adds nothing when the program runs, so the check is the type
checker's: pyright reads this file with the generated package. It also runs,
with the folder that holds the `models` package on the path:
    python use_check.py <folder>
"""

from __future__ import annotations

import json
import sys

sys.path.insert(0, sys.argv[1])

from models.typed_dicts.address_dict import AddressDict  # noqa: E402
from models.typed_dicts.category_dict import CategoryDict  # noqa: E402
from models.typed_dicts.employee_dict import EmployeeDict  # noqa: E402
from models.typed_dicts.keyworded_dict import KeywordedDict  # noqa: E402
from models.typed_dicts.metadata_dict import MetadataDict  # noqa: E402
from models.typed_dicts.order_dict import OrderDict, OrderGiftDict  # noqa: E402
from models.typed_dicts.order_item_dict import OrderItemDict  # noqa: E402
from models.typed_dicts.order_status_dict import OrderStatusDict  # noqa: E402
from models.typed_dicts.owner_dict import OwnerDict  # noqa: E402
from models.typed_dicts.pet_dict import PetDict  # noqa: E402
from models.typed_dicts.reactions_dict import ReactionsDict  # noqa: E402
from models.typed_dicts.shape_dict import ShapeDict  # noqa: E402
from models.typed_dicts.team_dict import TeamDict  # noqa: E402
from models.typed_dicts.typed_dict import TypedDict_  # noqa: E402
from models.typed_dicts.user_dict import UserDict  # noqa: E402


def main() -> None:
    address: AddressDict = {"line1": "1 Main St", "city": "Leeds"}
    item: OrderItemDict = {"sku": "a-1", "quantity": 2}
    status: OrderStatusDict = "shipped"
    gift: OrderGiftDict = {"wrap": True}

    # The keys are the keys of the wire, and a key that is not required can be absent.
    order: OrderDict = {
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
    loaded: OrderDict = json.loads('{"id": "o_2", "status": "pending", "items": [], "reference": "r", "placedAt": "2026-01-02T03:04:05Z"}')
    assert loaded.get("placedAt", "").startswith("2026")

    # The functional form: a key that is not a Python name, a keyword, and the name of a type.
    reactions: ReactionsDict = {"+1": 3, "first-name": "Ada"}
    keyworded: KeywordedDict = {"class": "a"}
    typed: TypedDict_ = {"list": ["a"]}
    assert reactions["+1"] == 3 and keyworded.get("class") == "a" and typed.get("list") == ["a"]

    user: UserDict = {"name": "Ada"}
    owner: OwnerDict = {"name": "Ada"}
    pet: PetDict = {"owner": owner}
    no_owner: PetDict = {"owner": None}
    assert user["name"] == "Ada" and pet["owner"] is not None and no_owner["owner"] is None

    # Self-recursion, and a cycle of two models.
    category: CategoryDict = {"name": "root", "children": [{"name": "leaf"}]}
    employee: EmployeeDict = {"name": "Ada"}
    team: TeamDict = {"members": [employee]}
    employee["team"] = team
    assert category.get("children", [])[0]["name"] == "leaf" and team["members"][0]["name"] == "Ada"

    metadata: MetadataDict = {"color": "red"}
    shapes: list[ShapeDict] = [address, metadata]
    assert metadata["color"] == "red" and len(shapes) == 2

    print("ok")


main()
