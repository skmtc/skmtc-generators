import { z } from "zod";

export const flavor = z.enum(["chocolate", "vanilla", "lemon", "carrot", "red-velvet"]);
