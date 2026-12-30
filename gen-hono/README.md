# @skmtc/gen-hono

OpenAPI to [Hono](https://hono.dev) server generator for [Skmtc](https://skm.tc).

For each operation it writes one route. The route checks the request against the document, calls a
handler that you write, and serves the response that the handler returns. The response is checked
against the document too.

**Skmtc is a framework, and this generator is a starting point.** It has sensible defaults for a
common API. It does not try to handle each API. When your API needs something else, you clone the
generator into your project and change its source: one small class for each part of the output. See
[When your API does not fit](#when-your-api-does-not-fit) and
[Change the generator](#change-the-generator).

The generated code imports `hono`, `@hono/zod-validator` and `zod` 4.

## Quick start

1. Create a Skmtc project in your repository:

   ```bash
   skmtc init my-api ./src
   ```

2. Install the generator and the two generators it uses:

   ```bash
   skmtc install @skmtc/gen-hono @skmtc/gen-zod @skmtc/gen-typescript my-api
   ```

3. Generate the server from your OpenAPI document:

   ```bash
   skmtc generate my-api ./openapi.json
   ```

4. Add the packages that the generated code imports:

   ```bash
   npm install hono @hono/zod-validator zod
   ```

5. Write `src/routes/deps.ts` and one handler file for each resource. See
   [What you write](#what-you-write). Your compiler lists each handler that is missing.

6. Serve the app:

   ```ts
   import { app } from '@/routes/app.generated.ts'

   export default app
   ```

Do not edit a `.generated.ts` file. The next `skmtc generate` writes it again. To change the output,
change the generator.

## What it writes

| File                                           | Contents                                                                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `@/routes/<resource>/<name>Route.generated.ts` | One operation: its schemas, the types of its handler, and its route                       |
| `@/routes/app.generated.ts`                    | `app`, a Hono instance that mounts each route                                             |
| `@/types/<model>.generated.ts`                 | Each model that a route refers to, from [`@skmtc/gen-zod`](https://jsr.io/@skmtc/gen-zod) |

The resource is the first segment of the path. Names come from the method and the path, never from
`operationId`: `GET /users/{id}` is `getApiUsersId`.

The parser makes each object, union and enum (two values or more) of the document a model. A model gets its name from
its place: the object of the `200` response of `GET /search` is `getApiSearchResponse`, in
`@/types/`. A JSON body or response that is an array or a scalar is a model there too. The route file
keeps the schemas of the parameters and of a form body.

For `GET /users/{id}`, with a `200` and a `404` response:

```ts
export const getApiUsersIdParams = z.object({ id: z.string() })

export type GetApiUsersIdInput = {
  context: Context<AppEnv>
  params: z.output<typeof getApiUsersIdParams>
}

export type GetApiUsersIdResult =
  | { status: 200; body: z.input<typeof user> }
  | { status: 404; body: z.input<typeof problem> }

export type GetApiUsersIdHandler = (
  input: GetApiUsersIdInput,
) => GetApiUsersIdResult | Promise<GetApiUsersIdResult>

export const getApiUsersIdRoute = new Hono<AppEnv>().get(
  '/users/:id',
  zValidator('param', getApiUsersIdParams, invalid),
  async (c) => {
    const result = await getApiUsersId({ context: c, params: c.req.valid('param') })

    switch (result.status) {
      case 200:
        return c.json(user.parse(result.body), 200)
      case 404:
        return c.json(problem.parse(result.body), 404)
    }
  },
)
```

The generator does not format its output. Run your formatter after `skmtc generate`.

## What you write

Two kinds of file hold what the document cannot state.

### `@/routes/deps.ts`

| Export      | The document states                         | You state                                           |
| ----------- | ------------------------------------------- | --------------------------------------------------- |
| `AppEnv`    | Nothing                                     | The bindings and variables of your Hono environment |
| `authorize` | The schemes and scopes each operation needs | How a credential is checked                         |
| `invalid`   | The schema of each part of the request      | The response to a request that fails it             |

```ts
import type { Context, MiddlewareHandler } from 'hono'

export type AppEnv = { Bindings: { DB: D1Database } }

type Requirement = Readonly<Record<string, readonly string[]>>

export const authorize =
  (requirements: readonly Requirement[]): MiddlewareHandler<AppEnv> => async (c, next) => {
    const token = c.req.header('authorization')
    const satisfied = requirements.some((requirement) =>
      Object.keys(requirement).every((scheme) => scheme === 'bearerAuth' && isValid(token))
    )

    if (!satisfied) {
      return c.json({ message: 'unauthorized' }, 401)
    }

    await next()
  }

export const invalid = (result: { success: boolean }, c: Context) =>
  result.success ? undefined : c.json({ message: 'invalid' }, 400)
```

`authorize` gets the `security` that applies to the operation, as the document states it: the
operation's own, or that of the document when the operation has none. A caller that satisfies one
requirement is let in, and each scheme of that requirement must hold. Do not accept a scheme that
you do not check. The requirement `{}` names no scheme, so each caller satisfies it.

A route imports `authorize` only when a `security` applies to its operation, and `invalid` only when
it has a validator.

### `@/routes/handlers/<resource>.ts`

One handler for each operation, declared with the generated type:

```ts
import type { GetApiUsersIdHandler } from '@/routes/users/getApiUsersIdRoute.generated.ts'

export const getApiUsersId: GetApiUsersIdHandler = async ({ context, params }) => {
  const user = await findUser(context.env.DB, params.id)

  return user === undefined
    ? { status: 404, body: { message: 'no such user' } }
    : { status: 200, body: user }
}
```

A handler returns a status and its body. A status that the operation does not allow, or the body of
another status, does not compile.

Hono gives a parameter with a `default` as absent when the request does not have it. To get the
default in the handler, set `applyDefaults` of gen-zod in `skmtc.config.json`:

```jsonc
{
  "settings": {
    "enrichments": {
      "@skmtc/gen-zod": { "_generator": { "applyDefaults": true } }
    }
  }
}
```

A `limit` with `default: 20` is then `z.coerce.number().int().default(20)`, and the handler gets
`20`.

## What a route does

**Requests**

- Path, query, header and cookie parameters each have a `zValidator`. The handler gets them as
  `params`, `query`, `headers` and `cookies`.
- A JSON body is validated as `json`. An `application/x-www-form-urlencoded` body is validated as
  `form`. The handler gets it as `body`.
- Hono gives parameters and form fields as text. Their schemas read a number from its text
  (`z.coerce.number()`), a boolean from `true` or `false` (`z.stringbool()`), and an array from one
  value or from several. The handler gets numbers, booleans and arrays. Blank text is not a number:
  `?page=` is refused, not read as 0.
- A parameter or a form field whose schema is a model reads text too. Such a schema is a `$ref`, or
  a union, an object or an enum that the parser makes a model. The route then uses the twin of the
  model that gen-zod writes for text, such as `pageSizeFromString`.
- A body under any other media type has no validator. The handler gets the stream of the request,
  unread, as `body`.
- An operation that a `security` applies to runs `authorize` before its validators.

**Responses**

- A response with a JSON body is parsed with its schema before it is served. A key that the document
  does not declare is not served. A body that the document does not allow throws a `ZodError`, which
  your `app.onError` gets.
- A response with a body under another media type is served as the handler gives it (a string, an
  `ArrayBuffer` or a stream), under the media type of the document.
- A response with no content is served with no body. So is a `204`, `205` or `304`, also when the
  document gives it content.
- The `default` response is for each status that the operation does not name. A handler returns it
  with the status it wants, for example `{ status: 503, body: { message: 'try later' } }`. A status
  that the operation names has to have the body of that status.

**The app**

- `app` chains each route, so it has the type of each route. Hono's RPC client reads it:
  `hc<typeof app>(url)`.
- Hono answers with the first route that matches. `app` mounts a path with a literal segment before
  a path with a parameter in that position, so `/users/me` is not answered by `/users/{id}`.
- Add your middleware to a Hono instance of your own, and mount `app` after it:

  ```ts
  import { Hono } from 'hono'
  import { cors } from 'hono/cors'
  import { app } from '@/routes/app.generated.ts'
  import type { AppEnv } from '@/routes/deps.ts'

  export default new Hono<AppEnv>().use(cors()).route('/', app)
  ```

The document does not state CORS, a limit on the size of a body, rate limits or request ids. They
are yours to add, as middleware.

## When your API does not fit

These are the cases the defaults do not handle. Each row says what you get, and the smallest thing
that solves it.

To leave an operation out, name it in `skmtc.config.json#settings.skip`, or list only the operations
you want in `settings.include`. To do more, change the generator: the last column names the file.

| Your document has                                                             | What you get                                                      | What to do                                                                                                                     |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| A parameter that is an enum of numbers                                        | The validator refuses each request. The literals do not read text | Declare the enum as strings, or change `ZodInteger.ts` in a clone of gen-zod                                                   |
| A response under a range (`4XX`), or a `default` with a body that is not JSON | No case. The handler cannot return it                             | Throw Hono's `HTTPException` in the handler and answer in `app.onError`. Or add a class. `RouteResponses.ts`, `RouteAction.ts` |
| An operation with only `default` or range responses                           | No route. The manifest lists it as `notSupported`                 | Give the operation a status in the document, or change `isSupported`. `mod.ts`                                                 |
| A status that Hono does not know, such as `529`                               | The route does not compile                                        | Skip the operation, or serve that status with `new Response(…)`. `JsonCase.ts`                                                 |
| Response headers                                                              | They are not in the result type                                   | Set them in the handler: `context.header('Retry-After', '30')`                                                                 |
| A `multipart/form-data` body                                                  | It is not validated. The handler gets the stream                  | Read it in the handler: `await context.req.parseBody()`                                                                        |
| A body that is not required                                                   | The route treats it as required                                   | `RouteInputs.ts`                                                                                                               |
| A JSON response under another media type, such as `application/problem+json`  | It is served as `application/json`                                | Pass the media type to `c.json`. `JsonCase.ts`                                                                                 |
| A response under a media range, such as `*/*`                                 | The range is sent as the `Content-Type`                           | Set the type in the handler, or leave the header out. `RawCase.ts`                                                             |
| `head` or `trace` operations                                                  | No route                                                          | Add the method, and a guard for `head`: Hono reads `HEAD` as `GET`. `mod.ts`, `HonoRoute.ts`                                   |
| A path parameter that is part of a segment, such as `/files/{name}.{ext}`     | The validator refuses each request                                | Skip the operation, or write that route by hand                                                                                |
| A model named `c`, `result`, `invalid` or `authorize`                         | The name is used twice in the route file, which does not compile  | Give the model another name with the `name` enrichment of gen-zod                                                              |
| An array parameter sent as one text: `X-Ids: 1,2,3`, or `explode: false`      | The text is one item, and is refused when the items are numbers   | Split the text in a clone of gen-zod (`ZodArray.ts`), or declare the parameter as a string and split it in the handler         |
| A JSON response that is a `oneOf` or `anyOf` with no discriminator            | The first member that matches is served, with its keys only       | Declare a discriminator, or put the member with the most keys first. Or serve the body unparsed. `JsonCase.ts`                 |
| A request with a body and a `Content-Type` that is not JSON, on a JSON route  | Hono does not read the body. The validator gets `{}`              | Refuse the content type in your middleware, before `app`                                                                       |
| A response with a `1XX` status                                                | No case. A `Response` cannot have that status                     | Nothing: Hono cannot send it                                                                                                   |
| Two operations that get one name, such as `/a/items` and `/a-items`, in one folder or in two | The second in the document gets `getApiAItemsRoute2`, with a warning. It calls `getApiAItems2` | Write both handlers. The second is a `GetApiAItemsHandler2`, in the handler file of its own resource. Or skip one operation, or correct the document |

A document that is not correct is common. Skmtc reads what the author meant where it can, and
`skmtc.config.json#settings.parse` changes how it reads. The generator does not repair a document.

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

`src/routes/cakes/getApiCakesRoute.generated.ts`:

```ts
import { flavor } from "@/types/flavor.generated.ts";
import { z } from "zod";
import { cakePage } from "@/types/cakePage.generated.ts";
import { problem } from "@/types/problem.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { getApiCakes } from "@/routes/handlers/cakes.ts";
import { type Context, Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export const getApiCakesQuery = z.object({
  flavor: flavor.optional(),
  vegan: z.stringbool().optional(),
  tags: z
    .preprocess((value) => (Array.isArray(value) ? value : [value]), z.array(z.string()))
    .optional(),
  limit: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.coerce.number().int().gte(1).lte(100),
    )
    .optional(),
  cursor: z.string().optional(),
});

export const getApiCakesHeaders = z.object({ "X-Request-Id": z.guid().optional() });

export type GetApiCakesInput = {
  context: Context<AppEnv>;
  query: z.output<typeof getApiCakesQuery>;
  headers: z.output<typeof getApiCakesHeaders>;
};

export type GetApiCakesResult =
  | { status: 200; body: z.input<typeof cakePage> }
  | { status: Exclude<ContentfulStatusCode, 200>; body: z.input<typeof problem> };

export type GetApiCakesHandler = (
  input: GetApiCakesInput,
) => GetApiCakesResult | Promise<GetApiCakesResult>;

export const getApiCakesRoute = new Hono<AppEnv>().get(
  "/cakes",
  authorize([{ ApiKey: [] }]),
  zValidator("query", getApiCakesQuery, invalid),
  zValidator("header", getApiCakesHeaders, invalid),
  async (c) => {
    const result = await getApiCakes({
      context: c,
      query: c.req.valid("query"),
      headers: c.req.valid("header"),
    });

    switch (result.status) {
      case 200:
        return c.json(cakePage.parse(result.body), 200);
    }

    return c.json(problem.parse(result.body), result.status);
  },
);
```

`src/routes/orders/createApiOrdersRoute.generated.ts`:

```ts
import { z } from "zod";
import { newOrder } from "@/types/newOrder.generated.ts";
import { order } from "@/types/order.generated.ts";
import { authorize, invalid, type AppEnv } from "@/routes/deps.ts";
import { zValidator } from "@hono/zod-validator";
import { createApiOrders } from "@/routes/handlers/orders.ts";
import { type Context, Hono } from "hono";

export const createApiOrdersCookies = z.object({ session: z.string().optional() });

export type CreateApiOrdersInput = {
  context: Context<AppEnv>;
  cookies: z.output<typeof createApiOrdersCookies>;
  body: z.output<typeof newOrder>;
};

export type CreateApiOrdersResult = { status: 201; body: z.input<typeof order> };

export type CreateApiOrdersHandler = (
  input: CreateApiOrdersInput,
) => CreateApiOrdersResult | Promise<CreateApiOrdersResult>;

export const createApiOrdersRoute = new Hono<AppEnv>().post(
  "/orders",
  authorize([{ OpenId: [] }]),
  zValidator("cookie", createApiOrdersCookies, invalid),
  zValidator("json", newOrder, invalid),
  async (c) => {
    const result = await createApiOrders({
      context: c,
      cookies: c.req.valid("cookie"),
      body: c.req.valid("json"),
    });

    switch (result.status) {
      case 201:
        return c.json(order.parse(result.body), 201);
    }
  },
);
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-hono/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-hono)
shows what this generator writes for each OpenAPI edge case.

## Change the generator

Clone the generator into your project. Skmtc then runs your copy:

```bash
skmtc clone my-api -g @skmtc/gen-hono
```

Each part of the output has one class, and the class is the place to change that part:

| To change                                                       | Edit                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------- |
| The folders, the file names and the names of handlers and types | `src/base.ts`                                                 |
| The module that handlers or `deps` are read from                | `src/base.ts`                                                 |
| Which operations get a route                                    | `isSupported` in `src/mod.ts`                                 |
| Which parts of a request are validated, and as what             | `src/RouteInputs.ts`                                          |
| The schema of the parameters or of a form                       | `src/InputSchema.ts`                                          |
| Which responses a handler can return                            | `src/RouteResponses.ts`                                       |
| The call of the validator, or the validation library            | `src/Validator.ts`                                            |
| What the handler gets, and how the route calls it               | `src/RouteAction.ts`, `src/HandlerInput.ts`                   |
| How a response is served, for example with no check of the body | `src/JsonCase.ts`, `src/RawCase.ts`, `src/EmptyCase.ts`       |
| The type of a result                                            | `src/JsonMember.ts`, `src/RawMember.ts`, `src/EmptyMember.ts` |
| How the routes are mounted, and their order                     | `src/HonoApp.ts`                              |

A class has a constructor, which stores the parts, and a `toString()`, which writes the code. To add
a kind of response or a kind of body, add a class and one line where the others are built.

The
[`skmtc-generator` skill](https://github.com/skmtc/skmtc/tree/main/deno/docs/skills/skmtc-generator)
has the rules for a generator. Give it to your coding agent before it changes one.

## Stack

gen-hono inserts definitions of `@skmtc/gen-zod`, which inserts types of `@skmtc/gen-typescript`.
Core needs both generators in the stack. To write only the files that the routes use, name the other
two in `skmtc.config.json#settings.skip`.

`get`, `post`, `put`, `delete`, `patch` and `options` operations are supported.

## License

[MIT](LICENSE).
