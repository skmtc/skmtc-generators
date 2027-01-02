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
| `src/cli/docs.generated.ts`           | The `docs` command, with one page for each command. Only with the `docs` setting                     |
| `src/sdk/…`, `src/types/…`            | The request of each operation and the types it uses, which the command inserts from `@skmtc/gen-sdk` |

A run writes only what a command inserts. Put the other three generators of the stack in `settings.skip`, so that they
write nothing by themselves.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each part of OpenAPI that Skmtc supports. Each
generator of operations shows its output for the same two operations, `listCakes` (`GET /cakes`) and `createOrder`
(`POST /orders`), so you can compare generators. Here they are the commands `cakes list` and `orders create`.

The code below is the output, formatted with `oxfmt` and its default options. For the same text in your project, put
`"format": [{ "formatter": "oxfmt" }]` in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format the
files.

<!-- deno-fmt-ignore-start -->

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/cli/cakes/list.generated.ts`:

```ts
import { Option, Command } from "commander";
import { collectStrings, parseInteger } from "@/cli/lib/parse.ts";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiCakesRequest } from "@/sdk/getApiCakes.generated.ts";
import { flavor } from "@/types/flavor.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesListCommandParams = z.object({
  flavor: flavor.optional(),
  vegan: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  limit: z.number().int().gte(1).lte(100).optional(),
  cursor: z.string().optional(),
  "X-Request-Id": z.guid().optional(),
});

export const cakesListCommand = new Command("list")
  .summary("List the cakes.")
  .description("Lists the cakes of the shop, one page at a time.")
  .exitOverride(exitOnCommanderError)

  .addOption(
    new Option("--flavor <value>", "Only cakes of this flavor.").choices([
      "chocolate",
      "vanilla",
      "lemon",
      "carrot",
      "red-velvet",
    ]),
  )
  .addOption(new Option("--vegan", "Only vegan cakes, or only the others."))
  .addOption(
    new Option(
      "--tags <value>",
      "Only cakes with each of these tags, with a comma between them.",
    ).argParser(collectStrings),
  )
  .addOption(
    new Option("--limit <value>", "How many cakes a page has. (default: 20)").argParser(
      parseInteger,
    ),
  )
  .addOption(new Option("--cursor <value>", "The cursor of the page, from the page before it."))
  .addOption(new Option("--x-request-id <value>", "An id that the shop writes to its logs."))

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes list",
      method: "GET",
      path: "/cakes",
      positionals: [],
      options: [
        { name: "flavor", in: "query", wire: "flavor", required: false, kind: "enum" },
        { name: "vegan", in: "query", wire: "vegan", required: false, kind: "boolean" },
        { name: "tags", in: "query", wire: "tags", required: false, kind: "list" },
        { name: "limit", in: "query", wire: "limit", required: false, kind: "integer" },
        { name: "cursor", in: "query", wire: "cursor", required: false, kind: "string" },
        {
          name: "x-request-id",
          in: "header",
          wire: "X-Request-Id",
          required: false,
          kind: "string",
        },
      ],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /cakes")
  .addHelpText("after", "Docs: cake-shop docs cakes list")
  .addHelpText("after", "To see the request, run: cake-shop cakes list --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesListCommandParams,
        values: {
          flavor: options.flavor,
          vegan: options.vegan,
          tags: options.tags,
          limit: options.limit,
          cursor: options.cursor,
          "X-Request-Id": options.xRequestId,
        },
        names: {
          flavor: "--flavor",
          vegan: "--vegan",
          tags: "--tags",
          limit: "--limit",
          cursor: "--cursor",
          "X-Request-Id": "--x-request-id",
        },
      });

      const request = buildRequest(
        client,
        getApiCakesRequest({
          query: {
            flavor: args.flavor,
            vegan: args.vegan,
            tags: args.tags,
            limit: args.limit,
            cursor: args.cursor,
          },
          headers: { "X-Request-Id": args["X-Request-Id"] },
        }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /cakes", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
```

`src/cli/orders/create.generated.ts`:

```ts
import { Option, Command } from "commander";
import { parseJson, parseInteger } from "@/cli/lib/parse.ts";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { createApiOrdersRequest } from "@/sdk/createApiOrders.generated.ts";
import { askText, bodyOption, requiredField, askedField, readBody } from "@/cli/lib/body.ts";
import { newOrder } from "@/types/newOrder.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const ordersCreateCommand = new Command("create")
  .summary("Place an order.")
  .description("Places an order for one cake or more.")
  .exitOverride(exitOnCommanderError)

  .addOption(new Option("--customer-id <value>", "(required in the body)"))
  .addOption(new Option("--items <value>", "(required in the body)").argParser(parseJson))
  .addOption(new Option("--delivery <value>", "(required in the body)").argParser(parseJson))
  .addOption(
    new Option("--priority <value>", "How soon the shop bakes an order: 1 is first.").argParser(
      parseInteger,
    ),
  )
  .addOption(new Option("--gift-wrap", "(default: false)"))
  .addOption(new Option("--notes <value>", ""))
  .option(
    "--body <value>",
    "The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given. The order to place.",
  )

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "orders create",
      method: "POST",
      path: "/orders",
      positionals: [],
      options: [
        { name: "customer-id", in: "body", wire: "customerId", required: true, kind: "string" },
        { name: "items", in: "body", wire: "items", required: true, kind: "json" },
        { name: "delivery", in: "body", wire: "delivery", required: true, kind: "json" },
        { name: "priority", in: "body", wire: "priority", required: false, kind: "integer" },
        { name: "gift-wrap", in: "body", wire: "giftWrap", required: false, kind: "boolean" },
        { name: "notes", in: "body", wire: "notes", required: false, kind: "string" },
      ],
      body: { mediaTypes: ["application/json"], required: true },
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: POST /orders")
  .addHelpText("after", "Docs: cake-shop docs orders create")
  .addHelpText("after", "To see the request, run: cake-shop orders create --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const body = await readBody({
        source: options.body,
        fields: {
          customerId: askedField(
            requiredField(bodyOption("customer-id", options.customerId)),
            askText(""),
          ),
          items: requiredField(bodyOption("items", options.items)),
          delivery: requiredField(bodyOption("delivery", options.delivery)),
          priority: bodyOption("priority", options.priority),
          giftWrap: bodyOption("gift-wrap", options.giftWrap),
          notes: bodyOption("notes", options.notes),
        },
        schema: newOrder,
        dryRun: options.dryRun === true,
      });
      const request = buildRequest(client, createApiOrdersRequest({ body }));

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("POST /orders", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
```

<!-- cake-shop:end -->

<!-- deno-fmt-ignore-end -->

The [`cake-shop/`](./cake-shop/) folder has the whole output, with the request functions that this generator inserts
from `@skmtc/gen-sdk` and the types from `@skmtc/gen-typescript`. [The document](https://jsr.io/@skmtc/cake-shop) is on
JSR.

## What a command has

- A path parameter is a positional argument. A query or a header parameter is an option.
- A property of a JSON body is an option. The properties of an object in the body are options with the name of the
  object before them (`--location-lat`).
- `--body` takes the whole body as JSON, or from a file. A body that is a union takes `--body` only.
- `--dry-run` and `--schema`, as above. A command that deletes asks first, and `--force` skips the question.
- The program has `--base-url`, and an option for each context parameter (below).

`SPEC.md` has each rule with its number.

## The docs command

With the `docs` setting, the program has a `docs` command. It reads the docs of the API from
[skmtc.dev](https://skmtc.dev), and prints them as Markdown.

```sh
cake-shop docs cakes create                       # the page of the command `cakes create`
cake-shop docs POST /cakes                        # the same page, by method and path
cake-shop docs cakes create --outline             # the headings of the page
cake-shop docs cakes create --section response    # one section, by the start of its heading
cake-shop docs cakes                              # the commands of the group `cakes`
cake-shop docs                                    # the overview of the API
cake-shop docs search "add a cake"                # the commands for a job
```

`docs search` prints each result as the next command to run:

```
$ cake-shop docs search "add a cake"
Add a cake.  POST /cakes
  cake-shop docs cakes create
```

- A command whose summary is the query comes first. Then come the commands whose summary or name has each word of the
  query. These need no network.
- After them come the results of the search of skmtc.dev. The variable `<PREFIX>_DOCS_API_URL` names another host for it
  than `https://api.skmtc.dev`.
- `--limit <n>` sets the most results, 10 by default. `--json` prints them as one array, with the address of each page.
- `cake-shop docs -- search` reads the page of a command named `search`.

- Each page has one section that the program adds, `## Command`, with the command that runs the operation.
- The help of each command has a line `Docs: cake-shop docs cakes create`.
- With a `revision` in the setting, the program reads the pages of that revision, so the docs agree with the document
  that the program is made from.
- A pipe gets each page as the Markdown of the site, so an agent reads it as it is. `--plain` gives the same at a
  terminal.
- The pages come from `https://skmtc.dev`. The variable `<PREFIX>_DOCS_URL` names another site, as `<PREFIX>_BASE_URL`
  names another base URL.

At a terminal, `cake-shop docs` with no target opens a search box. Enter opens the page of the command, and Esc leaves.

```
◆  Search the cake-shop docs
│
│  Search: order█
│  ● Get an order. (orders get · GET /orders/{orderId})
│  ○ Place an order.
│  ○ Cancel an order.
│  ↑/↓ to select • Enter: confirm • Type: to search
└
```

- A page at a terminal has styles: a heading is bold, code has a color, and a link to another operation shows its docs
  command. The variable `NO_COLOR` turns the colors off.
- A page that is longer than the terminal opens in the pager: the program that `PAGER` names, else `less -R`.
- In CI, and when stdin or stdout is not a terminal, there is no search box, no style and no pager.

The API must be on skmtc.dev. The command reads public pages, and sends no credential.

## Base files

The generated code imports hand-written files. They are in [`base-files/`](./base-files/), and a project copies them
once, to the same paths under its `basePath`, with the base files of `@skmtc/gen-sdk`:

| File               | What it has                                                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/bin.ts`       | The entry of the program                                                                                                                                 |
| `src/cli/lib/*.ts` | What each command calls: the check of the values, the body input, the prompts, the progress, the output, the exit codes. `docs.ts` is the `docs` command |
| `deno.json`        | The imports that the generated code needs: `commander`, `zod`, `@clack/prompts`, `ci-info`                                                               |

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
| `docs`              | Gives the program the `docs` command: `api`, the account and the API on skmtc.dev (`acme/cake-shop`), and optionally `revision`, the revision to read    |

A command, under its path, its method and `main`:

| Setting                                         | What it sets                                                                                                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `group`, `name`                                 | Where the command is, and its name                                                                                                                                                        |
| `hidden`, `availability`, `confirm`, `epilogue` | Its help and its question                                                                                                                                                                 |
| `parameters`, `properties`                      | For a parameter or a body property: `name`, `short`, `description`, `default`, `hidden`, `required`, `choices`, `positional`, `fromFile`, `sensitive`, and for a property `option: false` |

With no `group` and no `name`, the method and the path name the command: `GET /databases/{id}` is `databases get`. Two
commands with one name in one group stop the run, and so does a command with the name of a group. The message says which
name is taken. The enrichment defaults settle the usual cases.

An operation can be more than one command. Each key beside `main` is one more command, with the settings of its own key
only: `main` with the name `pause` and `instances-resume` with the name `resume` give two commands that send the same
request.

The generator reads no vendor key of the document, such as `x-forge-*` or `x-fern-*`. A project that wants what such
keys say writes it as these settings.

### The enrichment defaults

`skmtc describe <project>` gives the defaults of each command, as `enrichmentDefaults`. The host writes them into
`skmtc.config.json`, and you change them there. `skmtc generate` does not write them: copy them into
`settings.enrichments` yourself. A command gets a default only for a name that is taken:

| What is taken                                                                                                   | The default                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| The name of an option: a query parameter `force` beside the built-in `--force`                                  | `name: 'force-query'` for the parameter                                                           |
| The name of an action, by a group: `POST /customers/{id}/wallets` beside `GET /customers/{id}/wallets`          | `group: 'customers.wallets'` and `name: 'create'`: the command is `customers wallets create`      |
| The name of a command, by a command whose path has other parameters: `GET /assets/{code}` beside `/assets/{id}` | `name: 'get-by-code'`. The command with the fewest path parameters keeps its name, then the first |

- The defaults read the settings of the program, because an option of the program is a name that no command option can
  have. Work them out with the `contextParameters` that the run has.
- A run chooses no name. A name that is still taken stops the run, and the message names the setting to change.

## Limits

- The defaults settle the usual clash of names only. Two parameters with one name in two locations cannot be named apart
  (skmtc/skmtc-generators#338).
- The defaults do not name these commands apart, so set a `group` or a `name` for one of the two: two paths that are the
  same words (`/items` and `/items/`), a path segment that is a method word (`GET /funnels/list` beside `GET /funnels`),
  two commands whose parameters are the same words (`{asset_id}` and `{assetId}`), and three commands or more with one
  name where two of them lack the same parameter (skmtc/skmtc-generators#339).
- `readOnly` with `required`, and which string is a file: as in `@skmtc/gen-sdk`.
- The `docs` command reads the page of the first of two operations that have one page key on skmtc.dev, as `/pets` and
  `/pets/` do. It reads public pages only.

## Change what it writes

Generator source is the place to change the output: `skmtc clone` the package into a project and edit it. Each part of a
command is one class in `src/`, and `SPEC.md` has the table of the classes.
