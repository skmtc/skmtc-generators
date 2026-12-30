import { pickup, type Pickup } from "@/types/pickup.generated.ts";
import { shipping, type Shipping } from "@/types/shipping.generated.ts";
import { z } from "zod";

export const orderPropertiesDelivery = z.union([pickup, shipping]);

export type OrderPropertiesDelivery = Pickup | Shipping;
