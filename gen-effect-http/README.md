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
