import { z } from "zod";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { getApiCakesCakeIdPhoto } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";

export const getApiCakesCakeIdPhotoParams = z.object({ cakeId: z.guid() });

export type GetApiCakesCakeIdPhotoInput = {
  context: Context<AppEnv>;
  params: z.output<typeof getApiCakesCakeIdPhotoParams>;
};

export type GetApiCakesCakeIdPhotoResult =
  | { status: 404; body: z.input<typeof problem> }
  | { status: 200; body: string | ArrayBuffer | ReadableStream<Uint8Array> };

export type GetApiCakesCakeIdPhotoHandler = (
  input: GetApiCakesCakeIdPhotoInput,
) => GetApiCakesCakeIdPhotoResult | Promise<GetApiCakesCakeIdPhotoResult>;

export const getApiCakesCakeIdPhotoRoute = new Hono<AppEnv>().get(
  "/cakes/:cakeId/photo",
  authorize([{ ApiKey: [] }]),
  zValidator("param", getApiCakesCakeIdPhotoParams, invalid),
  async (c) => {
    const result = await getApiCakesCakeIdPhoto({ context: c, params: c.req.valid("param") });

    switch (result.status) {
      case 404:
        return c.json(problem.parse(result.body), 404);
      case 200:
        return c.body(result.body, 200, { "Content-Type": "image/png" });
    }
  },
);
