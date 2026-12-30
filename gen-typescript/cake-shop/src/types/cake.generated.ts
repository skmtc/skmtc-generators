import type { Flavor } from "@/types/flavor.generated.ts";
import type { Money } from "@/types/money.generated.ts";
import type { Decoration } from "@/types/decoration.generated.ts";
import type { CakePropertiesNutrition } from "@/types/cakePropertiesNutrition.generated.ts";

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
