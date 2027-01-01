# @skmtc/gen-sdk

A small TypeScript SDK for an OpenAPI document: one function for each operation, which turns typed arguments into a
request. `@skmtc/gen-cli` builds its commands on it, and it also runs alone.

The package is private, so it is not on JSR. A stack uses it as local source (`skmtc guide local-generator`).

## What it writes

For `GET /ips` with one query parameter:

```ts
import { type ApiRequest, exploded } from '@/sdk/lib/request.ts'

export type GetApiIpsRequestArgs = { query: { networks?: string | undefined } }

export const getApiIpsRequest = (args: GetApiIpsRequestArgs): ApiRequest => ({
  method: 'GET',
  path: `/ips`,
  query: [exploded('networks', args.query.networks)],
  security: [[]],
})
```

| File                          | What it has                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/sdk/<name>.generated.ts` | One operation: the type of its arguments and the function that makes the request. The name comes from the method and the path |
| `src/sdk/api.generated.ts`    | The document as a value: its servers and its security schemes, with the environment variable of each credential               |
| `src/types/*.generated.ts`    | The types of the models that an operation uses, from `@skmtc/gen-typescript`                                                  |

A function makes a request and does not send it. `buildRequest` and `sendRequest` of the base files do that, so a caller
can print a request in place of sending it.

A string with the format `binary` is a file: `z.file()` in Zod and `Blob` in TypeScript.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each part of OpenAPI that Skmtc supports. Each
generator of operations shows its output for the same two operations, `listCakes` (`GET /cakes`) and `createOrder`
(`POST /orders`), so you can compare generators.

The code below is the output, formatted with `oxfmt` and its default options. For the same text in your project, put
`"format": [{ "formatter": "oxfmt" }]` in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format the
files.

<!-- deno-fmt-ignore-start -->

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/sdk/getApiCakes.generated.ts`:

```ts
import type { Flavor } from "@/types/flavor.generated.ts";
import {
  exploded,
  joined,
  header,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { cakePage } from "@/types/cakePage.generated.ts";

export type GetApiCakesRequestArgs = {
  query: {
    flavor?: Flavor | undefined;
    vegan?: boolean | undefined;
    tags?: Array<string> | undefined;
    limit?: number | undefined;
    cursor?: string | undefined;
  };
  headers: { "X-Request-Id"?: string | undefined };
};

export const getApiCakesRequest = (args: GetApiCakesRequestArgs): ApiRequest => ({
  method: "GET",
  path: `/cakes`,
  query: [
    exploded("flavor", args.query.flavor),
    exploded("vegan", args.query.vegan),
    joined("tags", args.query.tags),
    exploded("limit", args.query.limit),
    exploded("cursor", args.query.cursor),
  ],
  headers: [header("X-Request-Id", args.headers["X-Request-Id"])],
  security: [[api.auth.ApiKey]],
});

export const getApiCakes = async (client: ApiClient, args: GetApiCakesRequestArgs) => {
  const response = await sendRequest(buildRequest(client, getApiCakesRequest(args)));

  return cakePage.parse(await readJson(response));
};
```

`src/sdk/createApiOrders.generated.ts`:

```ts
import type { NewOrder } from "@/types/newOrder.generated.ts";
import { api } from "@/sdk/api.generated.ts";
import {
  jsonBody,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { order } from "@/types/order.generated.ts";

export type CreateApiOrdersRequestArgs = { body: NewOrder };

export const createApiOrdersRequest = (args: CreateApiOrdersRequestArgs): ApiRequest => ({
  method: "POST",
  path: `/orders`,
  security: [[api.auth.OpenId]],
  body: jsonBody(args.body),
});

export const createApiOrders = async (client: ApiClient, args: CreateApiOrdersRequestArgs) => {
  const response = await sendRequest(buildRequest(client, createApiOrdersRequest(args)));

  return order.parse(await readJson(response));
};
```

<!-- cake-shop:end -->

<!-- deno-fmt-ignore-end -->

The [`cake-shop/`](./cake-shop/) folder has the whole output, with the types that this generator inserts from
`@skmtc/gen-typescript`. [The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

## Base files

The generated code imports two hand-written files. They are in [`base-files/`](./base-files/), and a project copies them
once, to the same paths under its `basePath`:

| File                     | What it has                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `src/sdk/lib/request.ts` | `ApiRequest`, the styles of a parameter (`exploded`, and the others), `buildRequest`, `sendRequest` |
| `src/sdk/lib/errors.ts`  | The errors that a request gives                                                                     |

With `skmtc push --base-files` they go to the hub project.

## Settings

The settings of the whole SDK are under `_generator` of `settings.enrichments['@skmtc/gen-sdk']` in `skmtc.config.json`.
Each is optional.

| Setting     | What it sets                                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `envPrefix` | The start of each environment variable that the SDK reads: `ACME` gives `ACME_TOKEN`. The default is the title of the document in upper snake case |
| `auth`      | For a security scheme, the environment variable of its credential (`env`, or `usernameEnv` and `passwordEnv` for HTTP Basic)                       |
| `security`  | The security requirements of each operation, in place of those of the document                                                                     |

`skmtc describe <project>` gives each setting with its description, and `skmtc config-schema <project>` writes a JSON
Schema that an editor checks the config with.

## Limits

- `readOnly` and `writeOnly` have one form. A property that is `readOnly` and in `required` refuses a correct request
  (skmtc/skmtc#807).
- Which string is a file is set by its format here, and not by the parser (skmtc/skmtc#806).

## Change what it writes

Generator source is the place to change the output: `skmtc clone` the package into a project and edit it. Each part of
the output is one class in `src/`.
