# @skmtc/gen-supabase-hono

Supabase Hono generator for [Skmtc](https://skm.tc)

The first segment of a path names the folder of its routes. Two paths whose
first segments differ only in case (`/support-items` and
`/support-Items/{id}`) share one file. Its folder has the spelling of the first
one that the run generates.

## Stack

gen-supabase-hono inserts definitions of `@skmtc/gen-zod`, which inserts
types of `@skmtc/gen-typescript`. Core needs both generators in the stack, so
install them too:

```bash
skmtc install @skmtc/gen-supabase-hono @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-supabase-hono inserts, name the other two in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-zod", "@skmtc/gen-typescript"] } }
```

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` (`GET /cakes`)
and `createOrder` (`POST /orders`), so you can compare generators.

The code below is the output, formatted with `oxfmt` and its default options.
For the same text in your project, put `"format": [{ "formatter": "oxfmt" }]`
in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format
the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `src/cakes/api.generated.ts`:

```ts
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
```

From `src/orders/api.generated.ts`:

```ts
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
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-supabase-hono/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-supabase-hono)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-supabase-hono
```

Edit the source in `.skmtc/<project>/gen-supabase-hono/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).