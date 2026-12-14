from __future__ import annotations

from .pickup import Pickup
from .shipping import Shipping


type NewOrderPropertiesDelivery = Pickup | Shipping
