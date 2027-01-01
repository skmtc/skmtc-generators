import { z } from "zod";

export type Flavor = "chocolate" | "vanilla" | "lemon" | "carrot" | "red-velvet";

export const flavor = z.enum(["chocolate", "vanilla", "lemon", "carrot", "red-velvet"]);
