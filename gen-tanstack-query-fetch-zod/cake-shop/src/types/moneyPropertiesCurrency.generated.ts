import { z } from "zod";

export const moneyPropertiesCurrency = z.enum(["EUR", "USD", "GBP"]);

export type MoneyPropertiesCurrency = "EUR" | "USD" | "GBP";
