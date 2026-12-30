import { Pickup } from "@/schema-effect/pickup.generated.ts";
import { Shipping } from "@/schema-effect/shipping.generated.ts";
import { Schema } from "effect";

export const OrderPropertiesDelivery = Schema.Union([Pickup, Shipping]);
