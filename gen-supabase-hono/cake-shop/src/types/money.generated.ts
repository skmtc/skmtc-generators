import { z } from "zod";
import { moneyPropertiesCurrency } from "@/types/moneyPropertiesCurrency.generated.ts";

export const money = z.object({
  amount: z.number().int().gte(0),
  currency: moneyPropertiesCurrency,
});
