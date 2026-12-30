import {
  type MoneyPropertiesCurrency,
  moneyPropertiesCurrency,
} from "@/types/moneyPropertiesCurrency.generated.ts";
import { z } from "zod";

export type Money = { amount: number; currency: MoneyPropertiesCurrency };

export const money = z.object({
  amount: z.number().int().gte(0),
  currency: moneyPropertiesCurrency,
});
