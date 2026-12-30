import * as v from "valibot";
import { moneyPropertiesCurrency } from "@/types/moneyPropertiesCurrency.generated.ts";

export const money = v.object({
  amount: v.pipe(v.number(), v.integer()),
  currency: moneyPropertiesCurrency,
});
