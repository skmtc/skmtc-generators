import { Schema } from "effect";
import { MoneyPropertiesCurrency } from "@/schema-effect/moneyPropertiesCurrency.generated.ts";

export const Money = Schema.Struct({
  amount: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  currency: MoneyPropertiesCurrency,
});
