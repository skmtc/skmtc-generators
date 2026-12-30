import * as v from "valibot";
import { pickup } from "@/types/pickup.generated.ts";
import { shipping } from "@/types/shipping.generated.ts";

export const newOrderPropertiesDelivery = v.union([pickup, shipping]);
