# @skmtc/gen-msw

MSW handler generator for [Skmtc](https://skm.tc)

## Stack

gen-msw inserts types of `@skmtc/gen-typescript`. Core needs that generator
in the stack, so install it too:

```bash
skmtc install @skmtc/gen-msw @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only the types that gen-msw inserts, name gen-typescript in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-typescript"] } }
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

From `src/mocks/handlers.generated.ts`:

```ts
export const getCakesHandler = http.get<never, never, CakePage>("/cakes", () => {
  return HttpResponse.json({
    items: [
      {
        name: "Black Forest",
      },
    ],
  });
});
```

From `src/mocks/handlers.generated.ts`:

```ts
export const postOrdersHandler = http.post<never, NewOrder, Order>("/orders", () => {
  return HttpResponse.json(undefined);
});
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-msw/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-msw)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-msw
```

Edit the source in `.skmtc/<project>/gen-msw/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).