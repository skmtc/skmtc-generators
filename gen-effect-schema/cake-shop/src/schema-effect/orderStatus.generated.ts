import { Schema } from "effect";

export const OrderStatus = Schema.Literals(["placed", "baking", "ready", "delivered", "cancelled"]);
