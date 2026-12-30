import { z } from "zod";
import { order } from "@/types/order.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { getApiOrdersOrderId } from "@/routes/handlers/orders.ts";
import { type Context, Hono } from "hono";

export const getApiOrdersOrderIdParams = z.object({ orderId: z.guid() });

export type GetApiOrdersOrderIdInput = {
  context: Context<AppEnv>;
  params: z.output<typeof getApiOrdersOrderIdParams>;
};

export type GetApiOrdersOrderIdResult =
  | { status: 200; body: z.input<typeof order> }
  | { status: 404; body: z.input<typeof problem> };

export type GetApiOrdersOrderIdHandler = (
  input: GetApiOrdersOrderIdInput,
) => GetApiOrdersOrderIdResult | Promise<GetApiOrdersOrderIdResult>;

export const getApiOrdersOrderIdRoute = new Hono<AppEnv>().get(
  "/orders/:orderId",
  authorize([{ ApiKey: [] }]),
  zValidator("param", getApiOrdersOrderIdParams, invalid),
  async (c) => {
    const result = await getApiOrdersOrderId({ context: c, params: c.req.valid("param") });

    switch (result.status) {
      case 200:
        return c.json(order.parse(result.body), 200);
      case 404:
        return c.json(problem.parse(result.body), 404);
    }
  },
);
