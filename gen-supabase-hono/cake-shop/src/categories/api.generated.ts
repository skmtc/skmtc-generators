import { Hono } from "hono";
import { cors } from "hono/cors";
import { sentry } from "@hono/sentry";
import { getCategoriesApi } from "@/categories/services.ts";
import { withSupabase } from "@/_shared/middleware.ts";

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
    allowMethods: ["GET"],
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

app.get("/categories", withSupabase, async (c) => {
  console.log("get /categories");

  const res = await getCategoriesApi({ supabase: c.get("supabase") })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
