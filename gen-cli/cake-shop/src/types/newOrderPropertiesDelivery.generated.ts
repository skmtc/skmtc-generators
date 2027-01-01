import { type Pickup, pickup } from "@/types/pickup.generated.ts";
import { type Shipping, shipping } from "@/types/shipping.generated.ts";
import { z } from "zod";

export type NewOrderPropertiesDelivery = Pickup | Shipping;

export const newOrderPropertiesDelivery = z.union([pickup, shipping]);
