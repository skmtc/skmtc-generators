# @skmtc/gen-effect-http

OpenAPI to [Effect](https://effect.website) 4 HTTP client generator for
[Skmtc](https://skm.tc). The generated code imports from `effect/http`, so it
needs `effect` 4.1 or later.

Writes one function per operation to
`@/client-effect/<endpointName>.generated.ts`, plus a barrel at
`@/client-effect/index.generated.ts`. Names come from method and path, never
`operationId`: `POST /search` is `createApiSearch`.

## What it renders

Each operation becomes
`(params, body) => Effect<…, HttpClientError | SchemaError, HttpClient>`:

- the request is built with `HttpClientRequest`: path parameters interpolated,
  query parameters set with `setUrlParams`, headers with `setHeaders`, and a
  JSON body encoded with the body schema;
- the response is decoded with the response schema, or only executed when the
  operation has no response body;
- the params schema is written to the same file. So is a body or response
  schema that is a scalar or an array. Each other body or response schema
  is a `$ref`, imported from
  [`@skmtc/gen-effect-schema`](https://jsr.io/@skmtc/gen-effect-schema).
  The parser makes an object, a union or an enum of two values or more a
  component with a name from the operation: the response of `POST /search`
  is `CreateApiSearchResponse`, in
  `@/schema-effect/createApiSearchResponse.generated.ts`.

The function knows nothing about transport. The caller provides the `HttpClient`
layer, which is where the base URL, authentication and status handling
(`HttpClient.filterStatusOk`) live.

`get`, `post`, `put`, `patch` and `delete` are supported. To generate only the
operations you call, scope a large document with `skmtc.config.json#settings.include`.

## Stack

gen-effect-http inserts definitions of `@skmtc/gen-effect-schema`, which
inserts types of `@skmtc/gen-typescript`. Core needs both generators in the
stack, so install them too:

```bash
skmtc install @skmtc/gen-effect-http @skmtc/gen-effect-schema @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-effect-http inserts, name the other two in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-effect-schema", "@skmtc/gen-typescript"] } }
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

`src/client-effect/getApiCakes.generated.ts`:

```ts
import { Flavor } from "@/schema-effect/flavor.generated.ts";
import { Schema, Effect } from "effect";
import { CakePage } from "@/schema-effect/cakePage.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const GetApiCakesParams = Schema.Struct({
  flavor: Schema.optional(Flavor),
  vegan: Schema.optional(Schema.Boolean),
  tags: Schema.optional(Schema.mutable(Schema.Array(Schema.String))),
  limit: Schema.optional(
    Schema.Int.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(100)),
  ),
  cursor: Schema.optional(Schema.String),
  "X-Request-Id": Schema.optional(Schema.String.check(Schema.isGUID())),
});

export const getApiCakes = (params: typeof GetApiCakesParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get(`/cakes`).pipe(
      HttpClientRequest.setUrlParams({
        flavor: params.flavor,
        vegan: params.vegan,
        tags: params.tags,
        limit: params.limit,
        cursor: params.cursor,
      }),
      HttpClientRequest.setHeaders({
        "X-Request-Id":
          params["X-Request-Id"] === undefined ? undefined : String(params["X-Request-Id"]),
      }),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(CakePage)(response);
  });
```

`src/client-effect/createApiOrders.generated.ts`:

```ts
import { Schema, Effect } from "effect";
import { NewOrder } from "@/schema-effect/newOrder.generated.ts";
import { Order } from "@/schema-effect/order.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const CreateApiOrdersParams = Schema.Struct({ session: Schema.optional(Schema.String) });

export const createApiOrders = (body: typeof NewOrder.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = yield* HttpClientRequest.post("/orders").pipe(
      HttpClientRequest.schemaBodyJson(NewOrder)(body),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Order)(response);
  });
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-effect-http/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-effect-http)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-effect-http
```

Edit the source in `.skmtc/<project>/gen-effect-http/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

Output paths are fixed in `src/base.ts`. To write to other paths, edit
`toExportPath` in the clone.
