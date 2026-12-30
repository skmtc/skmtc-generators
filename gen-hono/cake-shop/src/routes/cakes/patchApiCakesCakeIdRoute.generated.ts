import { z } from "zod";
import { patchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";
import { cake } from "@/types/cake.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { patchApiCakesCakeId } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";

export const patchApiCakesCakeIdParams = z.object({ cakeId: z.guid() });

export type PatchApiCakesCakeIdInput = {
  context: Context<AppEnv>;
  params: z.output<typeof patchApiCakesCakeIdParams>;
  body: z.output<typeof patchApiCakesCakeIdBody>;
};

export type PatchApiCakesCakeIdResult =
  | { status: 200; body: z.input<typeof cake> }
  | { status: 404; body: z.input<typeof problem> };

export type PatchApiCakesCakeIdHandler = (
  input: PatchApiCakesCakeIdInput,
) => PatchApiCakesCakeIdResult | Promise<PatchApiCakesCakeIdResult>;

export const patchApiCakesCakeIdRoute = new Hono<AppEnv>().patch(
  "/cakes/:cakeId",
  authorize([{ OAuth: ["cakes:write"] }]),
  zValidator("param", patchApiCakesCakeIdParams, invalid),
  zValidator("json", patchApiCakesCakeIdBody, invalid),
  async (c) => {
    const result = await patchApiCakesCakeId({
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
