import { z } from "zod";
import { customer } from "@/types/customer.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { getApiCustomersCustomerId } from "@/routes/handlers/customers.ts";
import { type Context, Hono } from "hono";

export const getApiCustomersCustomerIdParams = z.object({ customerId: z.guid() });

export type GetApiCustomersCustomerIdInput = {
  context: Context<AppEnv>;
  params: z.output<typeof getApiCustomersCustomerIdParams>;
};

export type GetApiCustomersCustomerIdResult =
  | { status: 200; body: z.input<typeof customer> }
  | { status: 404; body: z.input<typeof problem> };

export type GetApiCustomersCustomerIdHandler = (
  input: GetApiCustomersCustomerIdInput,
) => GetApiCustomersCustomerIdResult | Promise<GetApiCustomersCustomerIdResult>;

export const getApiCustomersCustomerIdRoute = new Hono<AppEnv>().get(
  "/customers/:customerId",
  authorize([{ Bearer: [] }]),
  zValidator("param", getApiCustomersCustomerIdParams, invalid),
  async (c) => {
    const result = await getApiCustomersCustomerId({ context: c, params: c.req.valid("param") });

    switch (result.status) {
      case 200:
        return c.json(customer.parse(result.body), 200);
      case 404:
        return c.json(problem.parse(result.body), 404);
    }
  },
);
