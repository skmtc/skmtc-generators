import { cake } from "@/types/cake.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { createApiCakes } from "@/routes/handlers/cakes.ts";
import { z } from "zod";
import { type Context, Hono } from "hono";

export type CreateApiCakesInput = { context: Context<AppEnv>; body: z.output<typeof cake> };

export type CreateApiCakesResult =
  | { status: 201; body: z.input<typeof cake> }
  | { status: 422; body: z.input<typeof problem> };

export type CreateApiCakesHandler = (
  input: CreateApiCakesInput,
) => CreateApiCakesResult | Promise<CreateApiCakesResult>;

export const createApiCakesRoute = new Hono<AppEnv>().post(
  "/cakes",
  authorize([{ OAuth: ["cakes:write"] }]),
  zValidator("json", cake, invalid),
  async (c) => {
    const result = await createApiCakes({ context: c, body: c.req.valid("json") });

    switch (result.status) {
      case 201:
        return c.json(cake.parse(result.body), 201);
      case 422:
        return c.json(problem.parse(result.body), 422);
    }
  },
);
