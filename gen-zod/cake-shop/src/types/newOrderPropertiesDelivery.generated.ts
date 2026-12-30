import { pickup } from "@/types/pickup.generated.ts";
import { shipping } from "@/types/shipping.generated.ts";
import { z } from "zod";

export const newOrderPropertiesDelivery = z.union([pickup, shipping]);
