import { z } from "zod";

export const orderStatus = z.enum(["placed", "baking", "ready", "delivered", "cancelled"]);

export type OrderStatus = "placed" | "baking" | "ready" | "delivered" | "cancelled";
