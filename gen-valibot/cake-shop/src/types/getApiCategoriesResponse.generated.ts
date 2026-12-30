import * as v from "valibot";
import { category } from "@/types/category.generated.ts";

export const getApiCategoriesResponse = v.array(category);
