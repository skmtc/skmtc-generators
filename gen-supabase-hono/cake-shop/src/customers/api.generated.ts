import { Hono } from "hono";
import { cors } from "hono/cors";
import { sentry } from "@hono/sentry";
import { getCustomersCustomerIdApi } from "@/customers/services.ts";
import { withSupabase, withClaims } from "@/_shared/middleware.ts";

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

app.get("/customers/:customerId", withSupabase, withClaims, async (c) => {
  console.log("get /customers/:customerId");

  const { customerId } = c.req.param();

  const res = await getCustomersCustomerIdApi({
    supabase: c.get("supabase"),
    claims: c.get("claims"),
    params: { customerId },
  })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
