import { z } from "zod";
import { createApiOrdersOrderIdCancelBodyPropertiesReason } from "@/types/createApiOrdersOrderIdCancelBodyPropertiesReason.generated.ts";
import { order } from "@/types/order.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { createApiOrdersOrderIdCancel } from "@/routes/handlers/orders.ts";
import { type Context, Hono } from "hono";

export const createApiOrdersOrderIdCancelParams = z.object({ orderId: z.guid() });

export const createApiOrdersOrderIdCancelBody = z.object({
  reason: createApiOrdersOrderIdCancelBodyPropertiesReason,
  comment: z.string().optional(),
});

export type CreateApiOrdersOrderIdCancelInput = {
  context: Context<AppEnv>;
  params: z.output<typeof createApiOrdersOrderIdCancelParams>;
  body: z.output<typeof createApiOrdersOrderIdCancelBody>;
};

export type CreateApiOrdersOrderIdCancelResult =
  | { status: 200; body: z.input<typeof order> }
  | { status: 409; body: z.input<typeof problem> };

export type CreateApiOrdersOrderIdCancelHandler = (
  input: CreateApiOrdersOrderIdCancelInput,
) => CreateApiOrdersOrderIdCancelResult | Promise<CreateApiOrdersOrderIdCancelResult>;

export const createApiOrdersOrderIdCancelRoute = new Hono<AppEnv>().post(
  "/orders/:orderId/cancel",
  authorize([{ ApiKey: [] }]),
  zValidator("param", createApiOrdersOrderIdCancelParams, invalid),
  zValidator("form", createApiOrdersOrderIdCancelBody, invalid),
  async (c) => {
    const result = await createApiOrdersOrderIdCancel({
      context: c,
      params: c.req.valid("param"),
      body: c.req.valid("form"),
    });

    switch (result.status) {
      case 200:
        return c.json(order.parse(result.body), 200);
      case 409:
        return c.json(problem.parse(result.body), 409);
    }
  },
);
