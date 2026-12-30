import { z } from "zod";

export const cakePropertiesNutrition = z.record(z.string(), z.number());

export type CakePropertiesNutrition = { [key: string]: number };
