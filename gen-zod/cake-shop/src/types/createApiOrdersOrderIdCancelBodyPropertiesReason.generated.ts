import { z } from "zod";

export const createApiOrdersOrderIdCancelBodyPropertiesReason = z.enum([
  "changed-mind",
  "too-late",
  "other",
]);
