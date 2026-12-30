import { flavor } from "@/types/flavor.generated.ts";
import { z } from "zod";
import { cakePage } from "@/types/cakePage.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { getApiCakes } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export const getApiCakesQuery = z.object({
  flavor: flavor.optional(),
  vegan: z.stringbool().optional(),
  tags: z
    .preprocess((value) => (Array.isArray(value) ? value : [value]), z.array(z.string()))
    .optional(),
  limit: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.coerce.number().int().gte(1).lte(100),
    )
    .optional(),
  cursor: z.string().optional(),
});

export const getApiCakesHeaders = z.object({ "X-Request-Id": z.guid().optional() });

export type GetApiCakesInput = {
  context: Context<AppEnv>;
  query: z.output<typeof getApiCakesQuery>;
  headers: z.output<typeof getApiCakesHeaders>;
};

export type GetApiCakesResult =
  | { status: 200; body: z.input<typeof cakePage> }
  | { status: Exclude<ContentfulStatusCode, 200>; body: z.input<typeof problem> };

export type GetApiCakesHandler = (
  input: GetApiCakesInput,
) => GetApiCakesResult | Promise<GetApiCakesResult>;

export const getApiCakesRoute = new Hono<AppEnv>().get(
  "/cakes",
  authorize([{ ApiKey: [] }]),
  zValidator("query", getApiCakesQuery, invalid),
  zValidator("header", getApiCakesHeaders, invalid),
  async (c) => {
    const result = await getApiCakes({
      context: c,
      query: c.req.valid("query"),
      headers: c.req.valid("header"),
    });

    switch (result.status) {
      case 200:
        return c.json(cakePage.parse(result.body), 200);
    }

    return c.json(problem.parse(result.body), result.status);
  },
);
