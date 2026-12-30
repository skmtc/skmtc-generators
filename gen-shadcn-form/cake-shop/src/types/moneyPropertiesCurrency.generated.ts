import { z } from "zod";

export type MoneyPropertiesCurrency = "EUR" | "USD" | "GBP";

export const moneyPropertiesCurrency = z.enum(["EUR", "USD", "GBP"]);
