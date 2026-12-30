import { category } from "@/types/category.generated.ts";
import { z } from "zod";

export const getApiCategoriesResponse = z.array(category);
