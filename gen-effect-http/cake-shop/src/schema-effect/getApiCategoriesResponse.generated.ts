import { Category } from "@/schema-effect/category.generated.ts";
import { Schema } from "effect";

export const GetApiCategoriesResponse = Schema.mutable(Schema.Array(Category));
