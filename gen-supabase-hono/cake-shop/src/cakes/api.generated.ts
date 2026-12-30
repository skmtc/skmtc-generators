import { Hono } from "hono";
import { cors } from "hono/cors";
import { sentry } from "@hono/sentry";
import {
  getCakesApi,
  postCakesApi,
  getCakesCakeIdApi,
  putCakesCakeIdApi,
  patchCakesCakeIdApi,
  deleteCakesCakeIdApi,
  getCakesCakeIdPhotoApi,
  putCakesCakeIdPhotoApi,
} from "@/cakes/services.ts";
import { withSupabase } from "@/_shared/middleware.ts";
import { cake } from "@/types/cake.generated.ts";
import { patchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";

export const app = new Hono();

app.use(
  "*",
  sentry({
    dsn: Deno.env.get("SENTRY_DSN_SUPABASE"),
    tracesSampleRate: 1.0,
  }),
);

app.onError((error, c) => {
  console.log("ERROR", error);

  c.get("sentry").captureException(error);

  return c.json({ message: "Internal server error" }, 500);
});

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    maxAge: 600,
    allowHeaders: [
      "authorization",
      "x-client-info",
      "apikey",
      "sentry-trace",
      "baggage",
      "content-type",
    ],
  }),
);

app.get("/cakes", withSupabase, async (c) => {
  console.log("get /cakes");

  const { flavor, vegan, tags, limit, cursor } = c.req.query();

  const res = await getCakesApi({
    supabase: c.get("supabase"),
    params: { flavor, vegan, tags, limit, cursor },
  })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.post("/cakes", withSupabase, async (c) => {
  console.log("post /cakes");

  const requestBody = await c.req.json();
  const body = cake.parse(requestBody);

  const res = await postCakesApi({ supabase: c.get("supabase"), body })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.get("/cakes/:cakeId", withSupabase, async (c) => {
  console.log("get /cakes/:cakeId");

  const { cakeId } = c.req.param();

  const res = await getCakesCakeIdApi({ supabase: c.get("supabase"), params: { cakeId } })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.put("/cakes/:cakeId", withSupabase, async (c) => {
  console.log("put /cakes/:cakeId");

  const { cakeId } = c.req.param();

  const requestBody = await c.req.json();
  const body = cake.parse(requestBody);

  const res = await putCakesCakeIdApi({ supabase: c.get("supabase"), body, params: { cakeId } })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.patch("/cakes/:cakeId", withSupabase, async (c) => {
  console.log("patch /cakes/:cakeId");

  const { cakeId } = c.req.param();

  const requestBody = await c.req.json();
  const body = patchApiCakesCakeIdBody.parse(requestBody);

  const res = await patchCakesCakeIdApi({
    supabase: c.get("supabase"),
    body,
    params: { cakeId },
  })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.delete("/cakes/:cakeId", withSupabase, async (c) => {
  console.log("delete /cakes/:cakeId");

  const { cakeId } = c.req.param();

  await deleteCakesCakeIdApi({ supabase: c.get("supabase"), params: { cakeId } })();

  return c.body(null, 204);
});
app.get("/cakes/:cakeId/photo", withSupabase, async (c) => {
  console.log("get /cakes/:cakeId/photo");

  const { cakeId } = c.req.param();

  await getCakesCakeIdPhotoApi({ supabase: c.get("supabase"), params: { cakeId } })();

  return c.body(null, 204);
});
app.put("/cakes/:cakeId/photo", withSupabase, async (c) => {
  console.log("put /cakes/:cakeId/photo");

  const { cakeId } = c.req.param();

  const res = await putCakesCakeIdPhotoApi({ supabase: c.get("supabase"), params: { cakeId } })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
