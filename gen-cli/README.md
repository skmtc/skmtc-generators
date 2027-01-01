# @skmtc/gen-cli

A command line program for an OpenAPI document, on [commander](https://github.com/tj/commander.js): one command for each
operation, in groups, with an option for each parameter and each property of the body.

```sh
cf ips list --networks jdcloud
cf ips list --dry-run    # print the request and send nothing
cf ips list --schema     # print what the command sends
```

It is a generic generator: nothing in it is for one API. What is for one API (the name of the program, its credentials,
the names of its commands) is in the settings of the project.

The package is private, so it is not on JSR. A stack uses it as local source, with `@skmtc/gen-sdk` beside it
(`skmtc guide local-generator`).

## What it writes

For `GET /ips`:

```ts
export const IpsListCommandParams = z.object({ networks: z.string().optional() })

export const ipsListCommand = new Command('list')
  .summary('Cloudflare/JD Cloud IP Details')
  .exitOverride(exitOnCommanderError)
  .addOption(new Option('--networks <value>', 'Specified as `jdcloud` to list IPs used by JD Cloud data centers.'))
  .option('--dry-run', 'Print the request and send nothing.')
  .option('--schema', 'Print the request this command sends, and exit.')
  .action(function () {
    return runAction(async () => {
      const options = this.opts()
      const globals = this.optsWithGlobals()
      const client = { api, baseUrl: globals.baseUrl }
      const args = checkArgs({
        schema: IpsListCommandParams,
        values: { networks: options.networks },
        names: { networks: '--networks' },
      })
      const request = buildRequest(client, getApiIpsRequest({ query: { networks: args.networks } }))

      if (options.dryRun === true) {
        printDryRun({ request })
      }

      const response = await withProgress('GET /ips', () => sendRequest(request))

      process.exitCode = await printResponse(response)
    })
  })
```

| File                                  | What it has                                                                                          |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/cli/<group>/<name>.generated.ts` | One command: its options, its check of the values, and its action                                    |
| `src/cli/<group>/index.generated.ts`  | One group: its help, and its commands and groups, each loaded when it runs                           |
| `src/cli/index.generated.ts`          | The program: its name, its global options and its groups                                             |
| `src/sdk/…`, `src/types/…`            | The request of each operation and the types it uses, which the command inserts from `@skmtc/gen-sdk` |

A run writes only what a command inserts. Put the other three generators of the stack in `settings.skip`, so that they
write nothing by themselves.

## What a command has

- A path parameter is a positional argument. A query or a header parameter is an option.
- A property of a JSON body is an option. The properties of an object in the body are options with the name of the
  object before them (`--location-lat`).
- `--body` takes the whole body as JSON, or from a file. A body that is a union takes `--body` only.
- `--dry-run` and `--schema`, as above. A command that deletes asks first, and `--force` skips the question.
- The program has `--base-url`, and an option for each context parameter (below).

`SPEC.md` has each rule with its number.

## Base files

The generated code imports hand-written files. They are in [`base-files/`](./base-files/), and a project copies them
once, to the same paths under its `basePath`, with the base files of `@skmtc/gen-sdk`:

| File               | What it has                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `src/bin.ts`       | The entry of the program                                                                                                |
| `src/cli/lib/*.ts` | What each command calls: the check of the values, the body input, the prompts, the progress, the output, the exit codes |
| `deno.json`        | The imports that the generated code needs: `commander`, `zod`, `@clack/prompts`, `ci-info`                              |

`output.ts` prints a response body as it is. An API with an envelope around each response has its own `output.ts` in its
project.

With `skmtc push --base-files` they go to the hub project.

## Settings

Each setting is in `settings.enrichments['@skmtc/gen-cli']` of `skmtc.config.json`, and each is optional.

The program, under `_generator`:

| Setting             | What it sets                                                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bin`               | The name of the program. The default comes from the title of the document                                                                                |
| `description`       | The help text of the program, in place of `info.description`                                                                                             |
| `contextParameters` | Parameters that each command fills from one global option, and then from one environment variable: `account_id` from `--account`, then `ACME_ACCOUNT_ID` |
| `scopeParameters`   | A pair of path parameters that context parameters fill, such as `{account_or_zone}/{account_or_zone_id}`                                                 |
| `groups`            | The help of each group, by its groups with a dot between them: `d1.time-travel`, with a `description` and an `epilogue`                                  |

A command, under its path, its method and `main`:

| Setting                                         | What it sets                                                                                                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `group`, `name`                                 | Where the command is, and its name                                                                                                                                                        |
| `hidden`, `availability`, `confirm`, `epilogue` | Its help and its question                                                                                                                                                                 |
| `parameters`, `properties`                      | For a parameter or a body property: `name`, `short`, `description`, `default`, `hidden`, `required`, `choices`, `positional`, `fromFile`, `sensitive`, and for a property `option: false` |

With no `group` and no `name`, the method and the path name the command: `GET /databases/{id}` is `databases get`.

An operation can be more than one command. Each key beside `main` is one more command, with the settings of its own key
only: `main` with the name `pause` and `instances-resume` with the name `resume` give two commands that send the same
request.

The generator reads no vendor key of the document, such as `x-forge-*` or `x-fern-*`. A project that wants what such
keys say writes it as these settings.

### The enrichment defaults

`skmtc describe <project>` gives the defaults of each command, worked out from its operation: a `name` for each option
whose own name is taken (`--force-query` beside the built-in `--force`). The host writes them into `skmtc.config.json`.

- The defaults read the settings of the program, because an option of the program is a name that no command option can
  have. Work them out with the `contextParameters` that the run has.
- A run chooses no name. An option whose name is still taken stops the run, and the message names the option and the
  `name` setting to change.

## Limits

- The defaults settle the usual clash of names only. Two parameters with one name in two locations cannot be named apart
  (skmtc/skmtc-generators#338).
- `readOnly` with `required`, and which string is a file: as in `@skmtc/gen-sdk`.

## Change what it writes

Generator source is the place to change the output: `skmtc clone` the package into a project and edit it. Each part of a
command is one class in `src/`, and `SPEC.md` has the table of the classes.
