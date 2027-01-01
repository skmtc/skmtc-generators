import { type Flavor, flavor } from "@/types/flavor.generated.ts";
import { type Money, money } from "@/types/money.generated.ts";
import { type Decoration, decoration } from "@/types/decoration.generated.ts";
import {
  type CakePropertiesNutrition,
  cakePropertiesNutrition,
} from "@/types/cakePropertiesNutrition.generated.ts";
import { z } from "zod";

export type Cake = {
  id: string;
  name: string;
  sku?: string | undefined;
  flavor: Flavor;
  price: Money;
  layers: number;
  vegan?: boolean | undefined;
  rating?: number | undefined;
  tags?: Array<string> | undefined;
  decoration?: Decoration | undefined;
  nutrition?: CakePropertiesNutrition | undefined;
  recipeNotes?: string | undefined;
  shape?: string | undefined;
  retiredAt?: (string | null) | undefined;
  createdAt: string;
};

export const cake = z.object({
  id: z.guid(),
  name: z.string().min(1).max(80),
  sku: z
    .string()
    .regex(/^CK-[0-9]{4}$/u)
    .optional(),
  flavor: flavor,
  price: money,
  layers: z.number().int().gte(1).lte(12),
  vegan: z.boolean().optional(),
  rating: z.number().gte(0).lte(5).optional(),
  tags: z.array(z.string()).optional(),
  decoration: decoration.optional(),
  nutrition: cakePropertiesNutrition.optional(),
  recipeNotes: z.string().optional(),
  shape: z.string().optional(),
  retiredAt: z.iso.datetime({ offset: true }).nullable().optional(),
  createdAt: z.iso.datetime({ offset: true }),
});
