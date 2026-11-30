# @skmtc/gen-hono

OpenAPI to [Hono](https://hono.dev) server generator for [Skmtc](https://skm.tc).

For each operation it writes one route. The route checks the request against the document, calls a
handler that you write, and serves the response that the handler returns. The response is checked
against the document too.

The generated code imports `hono`, `@hono/zod-validator` and `zod` 4.

## What it writes

| File                                           | Contents                                                                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `@/routes/<resource>/<name>Route.generated.ts` | One operation: its schemas, the types of its handler, and its route                       |
| `@/routes/app.generated.ts`                    | `app`, a Hono instance that mounts each route                                             |
| `@/types/<model>.generated.ts`                 | Each model that a route refers to, from [`@skmtc/gen-zod`](https://jsr.io/@skmtc/gen-zod) |

The resource is the first segment of the path. Names come from the method and the path, never from
`operationId`: `GET /users/{id}` is `getApiUsersId`.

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

`authorize` gets the `security` of the operation as the document states it. A caller that satisfies
one requirement is let in, and each scheme of that requirement must hold. Do not accept a scheme
that you do not check. The requirement `{}` names no scheme, so each caller satisfies it.

A route imports `authorize` only when its operation has `security`, and `invalid` only when it has a
validator.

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

A handler returns a status and its body. A status that the operation does not name, or the body of
another status, does not compile.

## What a route does

**Requests**

- Path, query, header and cookie parameters each have a `zValidator`. The handler gets them as
  `params`, `query`, `headers` and `cookies`.
- A JSON body is validated as `json`. A `multipart/form-data` or `application/x-www-form-urlencoded`
  body is validated as `form`. The handler gets it as `body`.
- A body under any other media type has no parser. The handler gets the stream of the request,
  unread, as `body`.
- An operation with `security` runs `authorize` before its validators.

**Responses**

- A response with a JSON body is parsed with its schema before it is served. A key that the document
  does not declare is not served. A body that the document does not allow throws a `ZodError`, which
  your `app.onError` gets.
- A response with a body under another media type is served as the handler gives it (a string, an
  `ArrayBuffer` or a stream), under the media type of the document.
- A response with no content is served with no body.

**The app**

`app` chains each route, so it has the type of each route. Hono's RPC client reads it:
`hc<typeof app>(url)`. Add your middleware to a Hono instance of your own, and mount `app` after it:

```ts
import { Hono } from 'hono'
import { app } from '@/routes/app.generated.ts'
import type { AppEnv } from '@/routes/deps.ts'

export default new Hono<AppEnv>().use(cors()).route('/', app)
```

## Limits

- `get`, `post`, `put`, `delete`, `patch` and `options` are supported.
- A route answers with the statuses that its operation names. `default` and a range such as `4XX`
  give no case. An operation that names no status gets no route.
- Hono gives a query, header or cookie value as a string. A parameter with a number or boolean
  schema thus fails its validator. Until gen-zod can coerce them, declare such parameters as
  strings, or clone the generator.
- Hono gives header names in lower case. A header parameter with upper case letters in its name does
  not match.
- Response headers are not in the result type.

## Stack

gen-hono inserts definitions of `@skmtc/gen-zod`, which inserts types of `@skmtc/gen-typescript`.
Core needs both generators in the stack, so install them too:

```bash
skmtc install @skmtc/gen-hono @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

To generate only the routes, name the other two in `skmtc.config.json#settings.skip`.

## License

[MIT](LICENSE).
