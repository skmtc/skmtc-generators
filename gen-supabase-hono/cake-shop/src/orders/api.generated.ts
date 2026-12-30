import { Hono } from "hono";
import { cors } from "hono/cors";
import { sentry } from "@hono/sentry";
import { newOrder } from "@/types/newOrder.generated.ts";
import {
  postOrdersApi,
  getOrdersOrderIdApi,
  postOrdersOrderIdCancelApi,
} from "@/orders/services.ts";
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
    allowMethods: ["POST", "GET"],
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

app.post("/orders", withSupabase, async (c) => {
  console.log("post /orders");

  const requestBody = await c.req.json();
  const body = newOrder.parse(requestBody);

  const res = await postOrdersApi({ supabase: c.get("supabase"), body })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.get("/orders/:orderId", withSupabase, async (c) => {
  console.log("get /orders/:orderId");

  const { orderId } = c.req.param();

  const res = await getOrdersOrderIdApi({ supabase: c.get("supabase"), params: { orderId } })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
app.post("/orders/:orderId/cancel", withSupabase, async (c) => {
  console.log("post /orders/:orderId/cancel");

  const { orderId } = c.req.param();

  const res = await postOrdersOrderIdCancelApi({
    supabase: c.get("supabase"),
    params: { orderId },
  })();

  if (!res) {
    return c.body(null, 404);
  }

  return c.json(res);
});
