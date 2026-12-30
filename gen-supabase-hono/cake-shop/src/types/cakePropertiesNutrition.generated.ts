import { z } from "zod";

export const cakePropertiesNutrition = z.record(z.string(), z.number());
