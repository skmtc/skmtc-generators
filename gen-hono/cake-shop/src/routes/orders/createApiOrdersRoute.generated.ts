import { z } from "zod";
import { newOrder } from "@/types/newOrder.generated.ts";
import { order } from "@/types/order.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { createApiOrders } from "@/routes/handlers/orders.ts";
import { type Context, Hono } from "hono";

export const createApiOrdersCookies = z.object({ session: z.string().optional() });

export type CreateApiOrdersInput = {
  context: Context<AppEnv>;
  cookies: z.output<typeof createApiOrdersCookies>;
  body: z.output<typeof newOrder>;
};

export type CreateApiOrdersResult = { status: 201; body: z.input<typeof order> };

export type CreateApiOrdersHandler = (
  input: CreateApiOrdersInput,
) => CreateApiOrdersResult | Promise<CreateApiOrdersResult>;

export const createApiOrdersRoute = new Hono<AppEnv>().post(
  "/orders",
  authorize([{ OpenId: [] }]),
  zValidator("cookie", createApiOrdersCookies, invalid),
  zValidator("json", newOrder, invalid),
  async (c) => {
    const result = await createApiOrders({
      context: c,
      cookies: c.req.valid("cookie"),
      body: c.req.valid("json"),
    });

    switch (result.status) {
      case 201:
        return c.json(order.parse(result.body), 201);
    }
  },
);
