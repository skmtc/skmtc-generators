import { z } from "zod";

export const pickup = z.object({ pickupAt: z.iso.datetime({ offset: true }) });
