# @skmtc/gen-express

Express server generator for [Skmtc](https://skm.tc)

Generates Express.js route handlers from OpenAPI operations with:
- Routes grouped by first path segment
- Valibot request/response validation
- Auth middleware based on OpenAPI security definitions
- External service function calls
- Type-safe parameter extraction

Two paths whose first segments differ only in case (`/support-items` and
`/support-Items/{id}`) share one file. Its folder has the spelling of the first
one that the run generates.

## Stack

gen-express inserts definitions of `@skmtc/gen-valibot`, which inserts types
of `@skmtc/gen-typescript`. Core needs both generators in the stack, so
install them too:

```bash
skmtc install @skmtc/gen-express @skmtc/gen-valibot @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-express inserts, name the other two in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-valibot", "@skmtc/gen-typescript"] } }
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

From `src/cakes/routes.generated.ts`:

```ts
app.get("/cakes", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { flavor, vegan, tags, limit, cursor } = req.query;

    const result = await getCakesService({ params: { flavor, vegan, tags, limit, cursor } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
```

From `src/orders/routes.generated.ts`:

```ts
app.post("/orders", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = v.parse(newOrder, req.body);

    const result = await postOrdersService({ body })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-express/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-express)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-express
```

Edit the source in `.skmtc/<project>/gen-express/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
