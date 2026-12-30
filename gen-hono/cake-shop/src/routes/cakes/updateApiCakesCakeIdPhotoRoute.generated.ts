import { z } from "zod";
import { updateApiCakesCakeIdPhotoResponse } from "@/types/updateApiCakesCakeIdPhotoResponse.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { updateApiCakesCakeIdPhoto } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";

export const updateApiCakesCakeIdPhotoParams = z.object({ cakeId: z.guid() });

export type UpdateApiCakesCakeIdPhotoInput = {
  context: Context<AppEnv>;
  params: z.output<typeof updateApiCakesCakeIdPhotoParams>;
  body: ReadableStream<Uint8Array> | null;
};

export type UpdateApiCakesCakeIdPhotoResult =
  | { status: 200; body: z.input<typeof updateApiCakesCakeIdPhotoResponse> }
  | { status: 404; body: z.input<typeof problem> };

export type UpdateApiCakesCakeIdPhotoHandler = (
  input: UpdateApiCakesCakeIdPhotoInput,
) => UpdateApiCakesCakeIdPhotoResult | Promise<UpdateApiCakesCakeIdPhotoResult>;

export const updateApiCakesCakeIdPhotoRoute = new Hono<AppEnv>().put(
  "/cakes/:cakeId/photo",
  authorize([{ OAuth: ["cakes:write"] }]),
  zValidator("param", updateApiCakesCakeIdPhotoParams, invalid),
  async (c) => {
    const result = await updateApiCakesCakeIdPhoto({
      context: c,
      params: c.req.valid("param"),
      body: c.req.raw.body,
    });

    switch (result.status) {
      case 200:
        return c.json(updateApiCakesCakeIdPhotoResponse.parse(result.body), 200);
      case 404:
        return c.json(problem.parse(result.body), 404);
    }
  },
);
