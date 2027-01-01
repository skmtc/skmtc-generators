import { z } from "zod";

export type CreateApiOrdersOrderIdCancelBodyPropertiesReason =
  | "changed-mind"
  | "too-late"
  | "other";

export const createApiOrdersOrderIdCancelBodyPropertiesReason = z.enum([
  "changed-mind",
  "too-late",
  "other",
]);
