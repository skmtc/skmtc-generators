import type { Money } from "@/types/money.generated.ts";

export type PatchApiCakesCakeIdBody = {
  name?: string | undefined;
  price?: Money | undefined;
  vegan?: boolean | undefined;
};
