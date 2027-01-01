import { z } from "zod";

export type CakePropertiesNutrition = { [key: string]: number };

export const cakePropertiesNutrition = z.record(z.string(), z.number());
