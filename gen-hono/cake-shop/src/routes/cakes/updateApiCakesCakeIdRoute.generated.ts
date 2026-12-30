import { z } from "zod";
import { cake } from "@/types/cake.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { updateApiCakesCakeId } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";

export const updateApiCakesCakeIdParams = z.object({ cakeId: z.guid() });

export type UpdateApiCakesCakeIdInput = {
  context: Context<AppEnv>;
  params: z.output<typeof updateApiCakesCakeIdParams>;
  body: z.output<typeof cake>;
};

export type UpdateApiCakesCakeIdResult =
  | { status: 200; body: z.input<typeof cake> }
  | { status: 404; body: z.input<typeof problem> };

export type UpdateApiCakesCakeIdHandler = (
  input: UpdateApiCakesCakeIdInput,
) => UpdateApiCakesCakeIdResult | Promise<UpdateApiCakesCakeIdResult>;

export const updateApiCakesCakeIdRoute = new Hono<AppEnv>().put(
  "/cakes/:cakeId",
  authorize([{ OAuth: ["cakes:write"] }]),
  zValidator("param", updateApiCakesCakeIdParams, invalid),
  zValidator("json", cake, invalid),
  async (c) => {
    const result = await updateApiCakesCakeId({
      context: c,
      params: c.req.valid("param"),
      body: c.req.valid("json"),
    });

    switch (result.status) {
      case 200:
        return c.json(cake.parse(result.body), 200);
      case 404:
        return c.json(problem.parse(result.body), 404);
    }
  },
);
