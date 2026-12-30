import { z } from "zod";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { deleteApiCakesCakeId } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";

export const deleteApiCakesCakeIdParams = z.object({ cakeId: z.guid() });

export type DeleteApiCakesCakeIdInput = {
  context: Context<AppEnv>;
  params: z.output<typeof deleteApiCakesCakeIdParams>;
};

export type DeleteApiCakesCakeIdResult =
  | { status: 404; body: z.input<typeof problem> }
  | { status: 204 };

export type DeleteApiCakesCakeIdHandler = (
  input: DeleteApiCakesCakeIdInput,
) => DeleteApiCakesCakeIdResult | Promise<DeleteApiCakesCakeIdResult>;

export const deleteApiCakesCakeIdRoute = new Hono<AppEnv>().delete(
  "/cakes/:cakeId",
  authorize([{ OAuth: ["cakes:write"] }]),
  zValidator("param", deleteApiCakesCakeIdParams, invalid),
  async (c) => {
    const result = await deleteApiCakesCakeId({ context: c, params: c.req.valid("param") });

    switch (result.status) {
      case 404:
        return c.json(problem.parse(result.body), 404);
      case 204:
        return c.body(null, 204);
    }
  },
);
