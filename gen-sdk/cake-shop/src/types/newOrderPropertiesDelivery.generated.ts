import type { Pickup } from "@/types/pickup.generated.ts";
import type { Shipping } from "@/types/shipping.generated.ts";

export type NewOrderPropertiesDelivery = Pickup | Shipping;
