import { z } from "zod";

export type Pickup = { pickupAt: string };

export const pickup = z.object({ pickupAt: z.iso.datetime({ offset: true }) });
