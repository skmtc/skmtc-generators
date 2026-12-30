# @skmtc/gen-fetch-example

The example generator from the Skmtc docs. It writes one `fetch` function
per GET or POST operation without path parameters, and takes one setting,
`baseUrl`, for the whole generator or for a single operation.

It exists to be read and cloned, not to be used in production:

```sh
skmtc clone -g @skmtc/gen-fetch-example <project>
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

`src/fetch/getApiCakes.generated.ts`:

```ts
export const getApiCakes = async () => {
  const res = await fetch("/cakes", { method: "GET" });

  return res.json();
};
```

`src/fetch/createApiOrders.generated.ts`:

```ts
export const createApiOrders = async (body: unknown) => {
  const res = await fetch("/orders", { method: "POST", body: JSON.stringify(body) });

  return res.json();
};
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-fetch-example/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-fetch-example)
shows what this generator writes for each OpenAPI edge case.
