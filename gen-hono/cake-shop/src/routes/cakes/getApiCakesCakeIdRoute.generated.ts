import { z } from "zod";
import { cake } from "@/types/cake.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { getApiCakesCakeId } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";

export const getApiCakesCakeIdParams = z.object({ cakeId: z.guid() });

export type GetApiCakesCakeIdInput = {
  context: Context<AppEnv>;
  params: z.output<typeof getApiCakesCakeIdParams>;
};

export type GetApiCakesCakeIdResult =
  | { status: 200; body: z.input<typeof cake> }
  | { status: 404; body: z.input<typeof problem> };

export type GetApiCakesCakeIdHandler = (
  input: GetApiCakesCakeIdInput,
) => GetApiCakesCakeIdResult | Promise<GetApiCakesCakeIdResult>;

export const getApiCakesCakeIdRoute = new Hono<AppEnv>().get(
  "/cakes/:cakeId",
  authorize([{ ApiKey: [] }]),
  zValidator("param", getApiCakesCakeIdParams, invalid),
  async (c) => {
    const result = await getApiCakesCakeId({ context: c, params: c.req.valid("param") });

    switch (result.status) {
      case 200:
        return c.json(cake.parse(result.body), 200);
      case 404:
        return c.json(problem.parse(result.body), 404);
    }
  },
);
