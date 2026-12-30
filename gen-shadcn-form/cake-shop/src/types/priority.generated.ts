import { z } from "zod";

export type Priority = 1 | 2 | 3;

export const priority = z.union([z.literal(1), z.literal(2), z.literal(3)]);
