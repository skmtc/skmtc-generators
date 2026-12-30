import { z } from "zod";

export const moneyPropertiesCurrency = z.enum(["EUR", "USD", "GBP"]);
