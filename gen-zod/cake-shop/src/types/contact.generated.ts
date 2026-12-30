import { z } from "zod";

export const contact = z.object({ email: z.email(), phone: z.string().optional() });
