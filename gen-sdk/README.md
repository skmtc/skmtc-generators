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
