# gen-cli: requirements

Status: draft spec, 2026-11-07. Nothing is built.

## 1. Summary

`@skmtc/gen-cli` turns each operation of an OpenAPI document
into one command of a command-line program. The generated code uses
[commander](https://github.com/tj/commander.js) to parse arguments and print
help, `fetch` to send requests, and gen-zod schemas to check parameters
before a request goes out.

Skmtc maps data to objects, and objects to code. The data is the operation,
with its enrichments. Producer constructors
build objects from it: a command holds its arguments, its options and its
action. `toString()` renders those objects as commander code. Nothing reads
command data at run time to build commands.

The request, the help text, `--dry-run` and `--schema` all come from the same
producers, so they cannot disagree.

Code that has nothing to do with the API (output, auth, body parsing, dry
runs, prompts, exit codes) is not generated. It is copied from `cf`'s
`src/lib`, adapted, and kept in the project as base files (§6.2).

Command settings (names, groups, hidden commands, confirmation, parameter
overrides, sensitive values) are Skmtc enrichments in `skmtc.config.json`
(§4). The generator reads no vendor key of the document.

## 2. Sources

| Source | What it gave |
| --- | --- |
| `skmtc-root/forge/src/lib.rs` | Groups, methods and what a command can be told: the settings of §4 |
| `skmtc-root/forge/src/name.rs` | Word splitting for names |
| `skmtc-root/forge/rfcs/mcp.md` | One tool per method, the request rules |
| `skmtc-root/forge/packages/fern-forge/README.md` | The parameter overrides, the epilogue, the help of a group |
| [Forge launch post](https://blog.cloudflare.com/forge-open-source-generation-pipeline) | The CLI is the first Forge target; outputs chain; handwritten commands sit beside generated ones |
| `cf` v1.0.0-beta.5 help output | The command shape: positionals, `--dry-run`, `--force`, `cf schema` |
| `gen-effect-http` | Operation projection, peer schemas through `insert` |
| `gen-msw` | Each subject inserts its parent, a projection with no subject, and adds itself: `context.insert({ projection }).toValue()`, then `add` |
| [`cloudflare/cf`](https://github.com/cloudflare/cf) `packages/cli` | The generated layout: one file for each command, one `index.ts` for each group that imports its direct children. The handwritten runtime in `src/lib`, which becomes our base files |

The open-source Forge repo has no CLI target. A Forge plugin in
`cloudflare/cf` (`packages/cli/generator/plugin`) builds the `cf` CLI. This
spec takes the naming model from Forge, and the command shape and file layout
from `cf`.

## 3. Goals and non-goals

### Goals

- **G1** `skmtc generate` and the base files give a CLI that runs. The only
  other hand-written file is a short `bin.ts`.
- **G2** Commands follow the structure of the API:
  `<bin> <group>... <command> <positionals> --options`.
- **G3** The settings can give the command tree that Forge gives for `cf`.
  A project for Cloudflare's API writes what the `x-forge-*` keys of its
  document say as enrichments.
- **G4** A document with no enrichments still gives a usable tree. Names
  come from method and path.
- **G5** Agents can use it: JSON output, compact when piped, `--dry-run` on
  every command, `--schema` on every command, fixed exit codes.
- **G6** Handwritten commands can sit beside generated commands.

### Non-goals for v1

- Interactive forms. Prompts for missing input (confirmation is the only
  prompt).
- Auth profiles, keychains, OAuth login flows.
- Automatic pagination (`--all`).
- Shell completion.
- Response validation. Request body validation (see §8, gap 4).
- Argument models that differ from the operation.
- Loading a group only when it is called. It needs dynamic imports, which
  lang-typescript does not write yet (§8, gap 1).
- A `schema <command path>` command with a catalog of every command, as `cf`
  has. v1 has `--schema` on each command instead (R39).
- Packaging (npm `bin`, `deno compile`).

## 4. Settings: enrichments

Each command setting is an enrichment in `skmtc.config.json`. A valibot
umbrella in `src/enrichments.ts` has the `generator` and `subject` scopes.
The `stack` scope is not declared. The subject key is
`[path][method][variant]`.

**R0** The settings of a command come from its enrichment only. The
generator reads no vendor key of the document: not on an operation, a
parameter or a schema, and not in the root. A setting that the enrichment
does not have gets its default. Example: with no `group` and no `name` in
the enrichment, method and path name the command (§5.2).

A value of the wrong type in `skmtc.config.json` is an error, and an error
during generation fails the run (§7.5).

What is specific to one API belongs to the project of that API. A document
can have keys that say what the settings say, such as Forge's `x-forge-*`,
Fern's `x-fern-*` and Cloudflare's `x-sensitive`. The project maps them to
the settings, in the script that writes its `skmtc.config.json`. The names
of the settings follow Forge's keys, so the map is short:
`x-forge-group-name` is `group`, and an `x-forge-params` entry is an entry
of `parameters` or of `properties`.

| Setting | Enrichment | Scope | Effect |
| --- | --- | --- | --- |
| Group path | `group` (dotted string) | subject | R3 |
| Command name | `name` | subject | R3 |
| Hidden | `hidden` | subject | Callable, not listed in help |
| Availability | `availability` (`alpha`, `beta`, `preview`, `generally-available`, `deprecated`, `legacy`) | subject | Label in help (`[beta]`) |
| Confirmation | `confirm` (sentence) | subject | Prompt; `--force` skips it (R21) |
| Epilogue | `epilogue` | subject | Text after the command help |
| Parameter overrides | `parameters` (by wire name) | subject | Table below |
| Property overrides | `properties` (by property path) | subject | Below the table |
| Group help | `groups` (by dotted group path, of `{ description, epilogue? }`) | generator | R37 |
| Program name | `bin` | generator | R25 |
| Program description | `description` (`info.description` is the default) | generator | R25 |
| Environment prefix | `envPrefix`, a setting of `@skmtc/gen-sdk` | generator | R27 |
| Credential variables | `auth` (by scheme name, of `{ env?, usernameEnv?, passwordEnv? }`), a setting of `@skmtc/gen-sdk` | generator | R28 |
| Security | `security` (alternatives of scheme names), a setting of `@skmtc/gen-sdk` | generator | R28: replaces every operation's |
| Context parameters | `contextParameters` (by wire name, of `{ option, short?, env, description? }`) | generator | R8 |
| Docs command | `docs` (of `{ api, revision? }`) | generator | R43 |
| Scope parameters | `scopeParameters` (by wire name, of `{ id, scopes: [{ value, context }] }`) | generator | R8a |

There is no setting to skip an operation. The consumer chooses the
operations with `skmtc.config.json` `include` or `skip`, and `isSupported`
checks structure only.

### 4.1 The enrichment defaults

The generator's `toEnrichmentDefaults` gives each supported operation its
enrichment defaults, as the subject enrichment of `main`. They come from
the operations and the settings of the program: a `name` for each option
whose own name is taken (R15), a `group` and a `name` for a command whose
default place is taken (below), and nothing else.
`skmtc describe --json` reports them as `enrichmentDefaults`. The host
writes them into `skmtc.config.json`, and the consumer edits them there.

Method and path name a command (§5.2). In many documents they give two
commands one place, or give a command the name of a group, and a run
stops for each (R5, R6). The defaults settle the two usual shapes, in
this order. A command whose default place is free gets no `group` and no
`name`.

1. An action whose word is also a group. `POST /customers/{id}/wallets` is
   the command `customers wallets` by the action rule, and
   `GET /customers/{id}/wallets` makes `customers wallets` a group. The
   POST is `create` in that group: `group: 'customers.wallets'`,
   `name: 'create'`. The defaults write each group as its words, with a dot
   between the groups.
2. Commands with one name in one group, after step 1. Their paths have the
   same words and different parameters. The command with the fewest path
   parameters keeps its name. Of two with the same number, the first in
   the document keeps it. Each other command gets
   `name: '<name>-by-<parameter>'`: its last path parameter that the keeper
   does not have, as words.

   | Operations | The second command |
   | --- | --- |
   | `GET /assets/{id}`, `GET /assets/{code}` | `assets get-by-code` |
   | `POST /links`, `POST /links/{linkId}` | `links create-by-link-id` |
   | `GET /monitors/changes`, `GET /monitors/{monitor_id}/changes` | `monitors changes list-by-monitor-id` |

   A name with a parameter is not `list`, so the command takes its subject
   as a positional (R7): `monitors changes list-by-monitor-id <monitor-id>`.

   The parameter in the name is not always the positional. The positional
   is the last path parameter (R7), and the name has the last one that the
   keeper lacks. `DELETE /agents/{agent_id}/metrics/{metric_id}` beside
   `DELETE /agents/metrics/{metric_id}` is
   `agents metrics delete-by-agent-id <metric-id> --agent-id <value>`.

The defaults settle these two shapes only, and they do not check that a
name they make is free. A run chooses no name: a place that is still taken
stops the run (R5, R6), and the consumer sets a `group` or a `name`. These
shapes stay for the consumer:

- two paths that are the same words (`/items` and `/items/`,
  `/changeSource` and `/change_source`);
- a path segment that is a method word (`GET /funnels/list` beside
  `GET /funnels`);
- a parameter segment with text beside the parameter (`{id}.json`);
- two commands whose parameters are the same words (`{asset_id}` and
  `{assetId}`);
- three commands or more with one name, where two of them lack the same
  parameter of the keeper. Step 2 compares each command with the keeper
  only, so both get one new name (`/flows/{t}/workers/{w}/done` and
  `/flows/workers/{w}/done` beside `/flows/{t}/workers/done`).

The defaults read every operation that can have a command. They do not
read `include` or `skip`, so a command can get a name that settles a clash
with an operation that the run leaves out.

A parameter override (`parameters.<wire>`) has these optional keys:

| Key | Type | Effect |
| --- | --- | --- |
| `name` | string | Positional or option name |
| `short` | one letter | Short option, as `-z` |
| `description` | string | Help text |
| `default` | scalar or `null` | Sent when the option is not given. A schema default is not sent (R12). `null` is no default, as `cf` reads it: none is sent, and help shows none |
| `hidden` | boolean | Not listed in help |
| `required` | boolean | Required even when the document says optional |
| `choices` | scalar array | Allowed values |
| `array` | boolean | Repeatable option |
| `positional` | boolean | `true` turns a query parameter into a positional. `false` turns a path parameter into an option |
| `fromFile` | `binary`, `base64` or `json` | The value is `@path`, read in that format |
| `sensitive` | boolean | `<redacted>` in `--dry-run` and error output |

A body property override (`properties.<property>`) has `name`, `short`,
`description`, `default`, `hidden`, `required`, `choices`, `fromFile` and
`sensitive`. Each key has the effect it has on a parameter. The key is
the property's path in the body, joined with `.`: `location.lat` for a
property inside `location` (R17). On an object that is flattened, `name`
and `hidden` apply: `name` renames the object's words in each flag inside
it, and `hidden` hides each option inside it.

Other ideas from Forge:

| Forge idea | Forge source | In this generator |
| --- | --- | --- |
| `Name` words | `src/name.rs` | `CliWords`: one splitting rule (R2), kebab-case |
| Request rules | `rfcs/mcp.md`, "The request" | The same rules in the request base file (§6.2) |

One difference: Forge drops an operation that has no group name or no method
name. This generator makes both from method and path (G4).

## 5. Command surface

### 5.1 Names

- **R1** A command path is `<group words...> <command words>`. Each name is
  kebab-case.
- **R2** One rule splits each name into words: a command, a group, an option
  from a wire name and a rename. Words split at `-`, `_`, other characters
  that are not letters or digits, and at three changes of case:
  - Where a lower-case letter meets a capital: `getByID` is `get-by-id`.
  - Where a digit meets a capital that starts a word: `ipv4Cidr` is
    `ipv4-cidr`. A capital with no lower-case letter after it stays:
    `require2FA` is `require2fa`.
  - After a run of two capitals or more, before a capital that starts a
    word: `hideIPAddress` is `hide-ip-address`, `getDNSByName` is
    `get-dns-by-name`. One capital is not a run: `OAuth` is `oauth`, `ETag`
    is `etag`. A plural and a version are not words: `signedURLs` is
    `signed-urls`, `TLSv1` is `tlsv1`. A plural is a capital and an `s`
    with no lower-case letter after it, so the words `As`, `Is` and `Us`
    read as one too: `JSONAsText` is `jsonas-text`.

  A digit stays with the word before it. All words are lower case. This
  differs from Forge `Name`, which splits a plural (`signed-ur-ls`) and after
  one capital (`o-auth`), and from cf's options, which do not split after a
  digit or in a run of capitals (`ipv4cidr`, `hide-ipaddress`). A name that
  the rule cannot know takes a `name` setting: `matchSNItoHost` is
  `match-sn-ito-host` by the rule.
- **R3** The group path and the command name follow R0: the subject
  enrichment (`group`, `name`), then method and path (§5.2). `group` is a
  dotted string: `d1.time-travel`.
- **R3a** Aliases. An operation is one command for each of its variants
  in `skmtc.config.json`. The consumer writes each variant as a key below
  the operation, beside `main`. Each variant has its own group, name,
  availability, `hidden`, confirmation, epilogue, parameter overrides and
  body property overrides, and it takes none of another variant's, as an
  alias in Forge takes none of its operation's. An operation with no
  variants in the config is one command, `main`, which method and path
  name. All the commands of an operation send the same request. Example:
  `PATCH .../instances/{id}/status` is `workflows instances pause`,
  `resume`, `terminate` and `restart`. Each one has `status` as a hidden
  option with its own default, so `pause` sends `status: pause`. `cf` does
  not read these overrides on an alias: its `pause` asks for the status.
- **R4** Never read `operationId`.
- **R5** When two operations give the same command path, the second one is an
  error, so the run fails (§7.5). The manifest records which command failed.
  To fix it, add a `group` or `name` enrichment. The enrichment defaults
  write that `name` for commands whose paths differ in their parameters
  (§4.1).
- **R6** When a group name is the same as a command name in the same parent
  group, the second one to arrive is an error, so the run fails (§7.5). The
  parent checks this when the child is inserted into it (§7.2), and the
  error says how to rename one of the two. The enrichment defaults write
  the `group` and the `name` of an action whose word is also a group
  (§4.1).

### 5.2 Names from method and path

The group path is the static segments of the path, in order. A parameter
(`{id}`) is not a word. The command name comes from the HTTP method:

| Method | Path ends with a static segment | Path ends with a parameter |
| --- | --- | --- |
| GET | `list` | `get` |
| POST | `create` | `create` |
| PUT | `update` | `update` |
| PATCH | `edit` | `edit` |
| DELETE | `delete` | `delete` |
| HEAD | `head` | `head` |

Action rule: a POST whose last segment is static and comes after a parameter
is an action. Example: `/databases/{id}/query`. The last segment is the command
name, and the group path stops before it.

| Operation | Command |
| --- | --- |
| `GET /databases` | `databases list` |
| `GET /databases/{database_id}` | `databases get <database-id>` |
| `POST /databases/{database_id}/query` | `databases query <database-id>` |
| `GET /databases/{database_id}/tables` | `databases tables list <database-id>` |

`OPTIONS` and `TRACE` are not supported. The path `/` has no group, so its
commands are at the root.

### 5.3 Positionals

- **R7** As in `cf`, a command's one positional is its subject: the last
  path parameter that is not a context parameter (R8). A `list` or `bulk…`
  command acts on no single item, so it has none. Every other path parameter
  names a parent of the item and is a required option:
  `tunnels connectors get <connector-id> --tunnel-id …`. The name is the
  override `name` (R0), else the wire name in kebab-case: `connector_id` is
  `<connector-id>`. The override `positional` wins either way: `true` makes
  another path parameter, or a query parameter, a positional (after the path
  parameters, in path-template order); `false` makes the subject an option.
  As in `cf`, a parameter with an override `default` is never a positional:
  the default fills its path segment. Example: `ai-search multi-search
  --namespace`, which is `default` when it is not given.
  `cf`'s Worker name (`--worker`) is a Cloudflare convention, not generated.
- **R8** Context parameters. A path parameter that is in the generator
  enrichment `contextParameters` is not a positional or a command option.
  Its value comes from a global option, then from an environment variable.
  Example, as in `cf`: `account_id` comes from `--account`, then
  `CLOUDFLARE_ACCOUNT_ID`. When both are missing, it is a usage error. As
  in `cf`, a query parameter with that name is an ordinary option: the
  `zone_id` filter of `accounts logs audit list` is `--zone-id`, and
  `CLOUDFLARE_ZONE_ID` does not fill it.
- **R8a** Scope parameters. The generator enrichment `scopeParameters`
  names a pair of path parameters: one takes the name of a scope, and the
  other takes the value of that scope's context parameter (R8). A path with
  both parameters of a pair has no positional or option for them. The
  first scope is the default. Another scope is used only when its context
  option is on the command line. Its environment variable is not read. The
  help tells how the scope is chosen. Example, as in `cf`:
  `/{account_or_zone}/{account_or_zone_id}/rulesets` sends
  `/accounts/<account>/rulesets`. With `--zone z1`, it sends
  `/zones/z1/rulesets`. `CLOUDFLARE_ZONE_ID` does not change the scope.
- **R9** An empty positional is a usage error (Forge rule).

### 5.4 Options

- **R10** Each query and header parameter is an option, `--<kebab-name>`.
  The parameter override can set the name, a short letter, the description
  and `hidden`.
- **R11** The resolved schema sets the kind of value. The overrides
  `choices`, `array` and `fromFile` replace the kind:

| Schema | Option |
| --- | --- |
| string | `--name <value>` |
| string enum | `--name <value>`, with choices |
| integer, number | Read as a number. A value that is not a number is a usage error |
| boolean | `--name`, and also `--no-name` when the default is `true` |
| array of scalars | Repeatable: `--id a --id b` |
| object with properties, in a body | One option for each property inside it (R17) |
| object, union, array of objects | JSON text, or `@path/to/file.json` |
| union with a string member | As a union. Text that is not JSON is the string: `--mode auto`. To send the string `5`, type `'"5"'` |
| no type (any value) | As a union with a string member |

- **R12** A parameter is required when the document or the override says so.
  Help shows the schema default, and the CLI does not send it. The CLI sends
  an override `default` when the option is not given.
- **R13** A deprecated parameter stays. Help shows "(deprecated)".
- **R14** Header parameters:
  - `Authorization` is dropped. Auth is global (§5.7).
  - `Accept` is dropped. The response gives it.
  - `Content-Type` is an option with choices only when the body has more than
    one media type.
  - Cookie parameters are ignored.
- **R15** Name clashes. The names are settled before generation, in the
  enrichment defaults (§4.1). When an option name is the same as a built-in
  option (`--help`, `--body`, `--dry-run`, `--force`, `--base-url`, a
  context option), the defaults give the option a `name` with its location
  as a suffix: `--force-query`, `--accept-header`. When a header option
  has the name of a query option, the header option gets `-header`. The
  defaults write a `name` only for an option whose own name is taken. A run
  chooses no name: an option whose name is still taken stops the run, and
  the run writes no file. The message names the command, the option and
  the setting to change. The defaults read the program's settings, so they
  must be worked out with the `contextParameters` that the run has.

  The defaults settle the usual case only. They do not check that the name
  they make is free, and they look at the fields in document order. So a
  query `force-query` before a query `force`, or two names that differ only
  in case or separator (`foo_bar`, `foo-bar`), still stop the run, and the
  consumer sets a `name`. One case has no setting: two parameters with the
  same name in two locations (a query `id` and a header `id`). The
  `parameters` setting has one entry for a name, so both get the same
  `name` (skmtc/skmtc-generators#338).

### 5.5 Request body

- **R16** Each command that has a body has `--body <json|@file|->`. The value
  is inline JSON, a file, or `-` for stdin. As in cf, `--body` is the whole
  body: when it is given, the field options are left out ("bypasses
  individual flags"), so there is one way to send each value. The body
  check (R36) still checks it; cf has no check.
- **R17** Field options. When the body is a JSON or form object with
  properties, each property that is not `readOnly` is also an option, with
  the kinds of R11. Without `--body`, the field options build the body. The
  property override (R0) can rename it or mark it hidden, required or
  sensitive.
  - A property that is an object with properties is flattened, as cf does:
    each property inside it is an option named after both
    (`--location-lat`), and the object has no option of its own. The
    object's words come from the override name, else its name.
  - Flattening stops at four levels: an object at the fourth level takes JSON
    (`--settings-a-b-c`). cf gives no option there.
  - A map (`additionalProperties` only), an object with no properties, a
    union and an array stay one option that takes JSON.
  - A property whose name has one of `/ ~ . [ ] { } ( )` has no option, as
    in cf: it is set with `--body`.
  - A property with no type (any value) is one option that takes JSON, or
    text that is not JSON (R11).
  - A nested option sets its key inside its object, next to the keys of the
    other options of that object.
  - A nested property is required in the body when its object requires it
    and the object is itself required. The body check (R36) still requires
    it once its object is given, and names the option as cf's generated
    commands do: `--source-address is required when any --source-* flag is
    set`, when another of the object's options was given.
- **R17a** The generator does not read the members of a union (`oneOf` or
  `anyOf`: core parses both as one union).
  - A union body has no field options. It takes `--body` only.
  - A body property that is a union is one option that takes JSON (R11).
  - No option conflicts with another, and no option needs another. The
    body check (R36) refuses a body that matches no member.
  - Another reading of a union is a parse setting of core, such as
    `parse.anyOf: unknown`. cf merges the members of a `oneOf` into one set
    of options. Core has no setting for that reading yet.
- **R17d** Body positionals. As in `cf`, a `properties` override with
  `positional: true` makes a top-level body property a positional. It comes after the parameters' positionals. Only a
  string, a number or a list of them can be one. A list takes the rest of
  the arguments: `registrar registrations check <domains...>`. The value
  goes in the body: `ai-search search <instance-id> [query]` sends
  `{"query": …}`. The positional is required when the body requires the
  property. The entry's description is the positional's help.
- **R17e** No option. A `properties` override with `option: false` gives the
  property no option, and no option to anything inside it. Its value goes
  in `--body`. The key is the property's path: `rule` or
  `recording_config.storage_config.bucket`. The types and the body check do
  not change. A project for Cloudflare's API sets these overrides to read
  properties next to a `oneOf` (edge case U10) as `cf` does. At the top of
  a body, the properties of the members get no option. Inside a property,
  the properties next to the `oneOf` get no option. The members' properties
  with no type get none too.
- **R18** As in `cf`, a property with the name of a parameter has no field
  option. Its value goes in `--body`. The other properties keep their
  options. Forge gives such a body no field options at all. When the body
  is not an object or a union of objects, there are no field options, and
  `--body` is the only input.
- **R19** Media types:

| Media type | Input |
| --- | --- |
| `application/json`, `*/*+json` | `--body` as JSON, field options |
| `application/x-www-form-urlencoded` | Field options, `--body` as a JSON object |
| `multipart/form-data` | Field options. A `format: binary` field takes `@path` and sends a file part. As in cf, an object is one option that takes JSON, not one option for each property inside it, and is sent as one part. As in cf, a file part with a `.` in its name has an option: the `_` or `.` at its start goes, and each `.` is a word break (`_worker.bundle` is `--worker-bundle`) |
| `application/octet-stream`, `text/*` | `--body @file` or `--body -` only. Sent as it is |
| Any other | The operation is not supported |

- **R19a** A raw body that can also be a form. As in `cf`, a body can have
  a raw default and also `multipart/form-data`. One part of the form has
  the raw schema (the same `$ref`). Then each other part of the form is an
  option. `--body` alone sends the raw bytes. When the user also gives a
  part option, the CLI sends the form. `--body` is then the part that has
  the raw schema. Example: `kv keys put k --body @value.txt --metadata
  '{"a":1}'` sends `value` and `metadata` as two parts.
- **R20** When the body has more than one media type, `--content-type`
  selects one. The default is the first JSON type. A raw type takes a file,
  and any other type takes JSON or the body options. With a raw type next to
  a default type that is not raw, `--body` is a file that is sent as it is,
  and the body options are not read. The SDK's request function takes the
  value or the bytes (`body: NewScript | Blob`), and sends bytes as the raw
  type. Only the first raw type is a choice.

### 5.6 Safety

- **R21** A command needs confirmation when it has a confirmation sentence
  (the `confirm` enrichment), or the method DELETE. An empty sentence still
  needs confirmation, as in Forge.
- **R22** To confirm, the CLI shows the `confirm` sentence (when there is
  one) and the method and URL, with secrets masked. Then it asks y/N on the
  TTY, and the default is no. The URL includes the base URL, so the question
  shows which API gets the request. `-f, --force` skips the question;
  `--quiet` does not. With no TTY and no `--force`, the CLI refuses and
  exits with code 4. Each answer that is not yes, Ctrl+C included, also
  exits with code 4.
- **R23** Each command has `--dry-run`. It prints the request as JSON
  (method, URL, headers, body), sends nothing, and exits with code 0.
  Credentials and sensitive values (R10, R17) print as `<redacted>`, as in cf.
- **R24** `--dry-run` does not ask for confirmation.

### 5.7 Program, base URL and auth

- **R25** The program name is the generator enrichment `bin`, else
  `info.title` in kebab-case. `--version` prints `info.version`. The program
  description is the generator enrichment `description`, else
  `info.description`. A document's `info.description` is often written for a
  docs site, as Cloudflare's is.
- **R26** The base URL is the first of: `--base-url`, `<PREFIX>_BASE_URL`,
  `servers[0].url` with the defaults of its variables. A relative server URL
  with no override is a usage error.
- **R27** `<PREFIX>` is the generator enrichment `envPrefix` of
  `@skmtc/gen-sdk`, else `info.title` in upper snake case. The SDK reads the
  variables, so the setting is the SDK's.
- **R28** Auth comes from `components.securitySchemes`. The operation's
  `security` selects the schemes, else the document's `security` does:

| Scheme | Environment variable | Sent as |
| --- | --- | --- |
| http bearer, oauth2, openIdConnect | `<PREFIX>_TOKEN` | `Authorization: Bearer <token>` |
| http basic | `<PREFIX>_USERNAME`, `<PREFIX>_PASSWORD` | `Authorization: Basic <base64>` |
| apiKey | `<PREFIX>_API_KEY` for one scheme, `<PREFIX>_<SCHEME>` for more than one | A header or a query parameter, by the scheme's `in` and `name` |

The CLI sends the first alternative whose credentials are all set. Two
generator enrichments of `@skmtc/gen-sdk` change what the document gives:

- `auth` names a scheme's variables in place of the defaults above:
  `{ "api_token": { "env": "CLOUDFLARE_API_TOKEN" } }`. It takes `env`, or
  `usernameEnv` and `passwordEnv` for basic.
- `security` replaces the security of the document and of every operation,
  `security: []` included. It is a list of alternatives, each a list of scheme
  names sent together: `[["api_token"], ["api_email", "api_key"]]`. Use it when
  the document is wrong. On 1,079 Cloudflare operations, one requirement asks
  for the token, the email and the key at once, so a token alone sends nothing.

A scheme name in `auth` or `security` that is not in
`components.securitySchemes` fails each request function of the SDK, and so
each command, with the name in the message.

- **R29** In v1, credentials come only from the environment. There is no
  `--token` option, because shell history keeps options.
- **R30** A missing credential does not stop the request. The CLI prints the
  API's 401 response and exits with code 1.

### 5.8 Output and exit codes

- **R31** A 2xx response with a JSON body goes to stdout. It is indented when
  stdout is a TTY, and on one line when it is not.
- **R32** A 2xx response with no body writes nothing to stdout.
- **R33** A 2xx text body goes to stdout as it is. A binary body goes to
  stdout as bytes. When stdout is a TTY, the CLI does not write the bytes. It
  tells the user to redirect stdout and exits with code 2.
- **R33a** As in `cf`, a command whose success response is binary has
  `--text`. With it, the CLI writes the body as UTF-8 text, also to a TTY.
  The success response is binary when one of its media types is in cf's
  list (`application/octet-stream`, `application/pdf`, `application/zip`,
  `application/vnd.google.protobuf`, `application/vnd.tcpdump.pcap`,
  `multipart/form-data`), or is an `image/` or `audio/` type. On such a
  command, `text` is a built-in option name (R15). On other commands, a
  `text` parameter keeps `--text`.
- **R34** A response that is not 2xx writes `{ "status": <n>, "body": <body> }`
  to stderr. A JSON body is parsed first.
- **R35** Exit codes:

| Code | Meaning |
| --- | --- |
| 0 | Success, or `--dry-run` |
| 1 | The API answered with a status that is not 2xx |
| 2 | Usage or validation error. stderr lists each problem by option or positional name |
| 3 | Network error: no response |
| 4 | Confirmation refused, or not possible |
| 130 | A question for a missing value was cancelled (ctrl+c or esc), as in cf |

- **R36** Before a request, the CLI checks the parameters with the gen-zod
  params schema. The path of each zod issue maps back to its option or
  positional name. A parameter of a `readOnly` type is in the schema like
  any other: `readOnly` is for a property of a body, and core's
  `toParametersObject()` gives no `readOnly` property. It also checks a JSON, form or multipart body, as it is
  sent, with the gen-zod body schema: a `$ref` body is the peer's named
  model, and an inline one renders beside the command. A body issue maps
  back to its field option, else to `--body`. Each problem reads in cf's
  words (`@/cli/lib/problems.ts`): a missing option as in cf's generated
  commands (`--name is required (or pass --body with this field set).`; a
  parameter: `--page is required`).

  A union body that matches no member names the problems of the member
  that the body came closest to: the member with the fewest problems. Of
  equal members, the first one counts. Example:
  `--tls-settings-cert-verification-mode is required when any --tls-settings-* flag is set`.
  A union with no member problems
  says `--body must match an allowed shape`.

  As in cf, a required body option of text or enum kind that is missing is
  asked for first, when there is no `--body` and no `--dry-run`, and the
  body is required or one of its options was given: on a terminal, a text,
  masked (a sensitive option) or pick-one question, its description as the
  question (each such option carries `prompt`); with no terminal, a
  sensitive one is read from piped stdin. One that was not asked reads as
  cf's prompts say it: `--name is required. Pass --name <value> or run
  interactively.`, `… Pipe the value via stdin, pass --token <value>, or run
  interactively.`, `--kind is required (one of: a, b). Pass --kind <value>
  or run interactively.`. A cancelled question exits 130.

  Without `--body`, the options a nested
  object requires that are missing, when another of its options was given,
  are one line, `--a, --b are required when any --group-* flag is set`: each
  nested body option carries its object's words (`group`). A required
  object that is missing names each option it requires (each body option
  carries `required`). A value that does not fit reads as in cf's
  `schema-flags.ts` (`--name must be a string`, `--code must be at least 2
  characters`, `--kind must be one of: a, b`, `--body must match an allowed
  shape`). A problem cf has no words for keeps zod's message after a colon.
  A raw body has no check.

### 5.9 Help and schema

- **R37** Group help shows the description and epilogue of the group: the
  generator enrichment `groups`, by dotted group path. A group name is
  matched as a name, so the key `d1.time_travel` is the group
  `d1 time-travel`. Commands are sorted by name. Hidden commands are
  not listed.
- **R38** Command help shows: the summary (else the first line of the
  description), the description, the positionals, and the options with kind,
  choices, default, "(required)" and availability label. Then the epilogue
  (R0), when there is one. Then `Runs: METHOD /path`, so a reader can find
  the operation in the API docs. The last line is
  `To see the request, run <command> --schema`.
- **R39** Each command has `--schema`. It prints the request that the command
  sends, as JSON: method, path, positionals and options with location and
  wire name, body media types, confirmation and availability. It needs no
  positionals: it prints and exits while the arguments are parsed, as
  `--help` does. The producers that render the request code also render this
  JSON, so the two cannot disagree.
- **R40** Root help tells agents to run `<command> --schema` to see a
  request, as `cf` tells them to run `cf schema`.

### 5.10 Handwritten commands

- **R41** The generated program exports `cli`, the root command. A
  handwritten `bin.ts` imports it, adds its own commands, calls
  `cli.loadCalled` (R42), and calls `parseAsync`. No generated file imports
  `bin.ts`.
- **R42** The program's children load on demand, as in `cf`. The root index
  does not import them. The program is a `LazyProgram`, a commander `Command`
  from the base file `lazy.ts`, and each child is one `.addLazyChild({...})`
  call in its chain: the child's name, its line in the root's help, whether
  it is hidden, and a loader that imports its file (`TsDynamicImport`).
  `loadCalled` parses the root's own options, loads the child the arguments
  call (`help <name>` loads `<name>`), and adds each other child by its name
  and help line only. So `cf --help` loads no child, and `cf d1 list` loads
  only `d1`. Levels below the program stay static. On Cloudflare's document,
  `cf --help` went from about 1.55 s to 0.60 s warm, with the same help text.

```ts fragment
// bin.ts: yours, not generated
import process from 'node:process'
import { cli } from '@/cli/index.generated.ts'

cli.command('login').description('Save a token').action(login)

await cli.loadCalled(process.argv.slice(2))
await cli.parseAsync()
```

```ts fragment
// src/cli/lib/lazy.ts: a base file, not generated
import { Command } from 'commander'

export type LazyChild = {
  name: string
  summary: string
  hidden: boolean
  load: () => Promise<Command>
}

export class LazyProgram extends Command {
  #children: LazyChild[] = []

  addLazyChild(child: LazyChild): this {
    this.#children.push(child)

    return this
  }

  async loadCalled(args: string[]): Promise<void> {
    const [first, second] = this.parseOptions(args).operands
    const called = first === 'help' ? second : first

    for (const child of this.#children) {
      if (child.name === called) {
        this.addCommand(await child.load(), { hidden: child.hidden })
      } else {
        this.command(child.name, { hidden: child.hidden }).description(child.summary)
      }
    }
  }
}
```

### 5.11 The `docs` command

The `docs` command reads the docs of the API from skmtc.dev, as
[`stripe docs`](https://docs.stripe.com/cli/docs) reads Stripe's. The pages
are fetched, and not written by the generator: skmtc.dev serves a Markdown
page for each operation of an API that it has.

- **R43** The generator enrichment `docs`, of `{ api, revision? }`, gives the
  program the `docs` command. `api` is the account and the API on skmtc.dev
  with a slash between them: `acme/cake-shop`. With no `docs` setting the
  program has no `docs` command, and the output is the output without this
  section.
- **R44** The command is a lazy child of the program (R42), named `docs`. A
  command or a group of the API with that name is an error, as two children
  with one name are (R6).
- **R45** `@/cli/docs.generated.ts` exports `docsCommand`, the index of the
  docs pages: a `DocsProgram` from the base file `docs.ts`, with one
  `.addPage({...})` for each command. A page has the command with its groups,
  the method, the path, the key of its page, its summary with no availability
  label, whether it is hidden, and a loader that imports the command's file.
  The file imports no command.
- **R46** The key of a page is the key that skmtc.dev gives the operation:
  the path, with each `{name}` as `:name`, then the method in lower case.
  `GET /cakes/{cakeId}` is `cakes/:cakeId/get`. A parameter with an RFC 6570
  operator or a pattern keeps its name only. The rule is
  `toOperationPathKey` of skmtc-hub (`packages/web-routes`). The generator
  writes the key, so the base file has no copy of the rule.
- **R47** Command help shows `Docs: <bin> docs <command>` after the `Runs:`
  line (R38). Root help shows
  `To read the docs of a command, run: <bin> docs <command>` after the line
  of R40.
- **R48** What the command prints:

| Call | Output |
| --- | --- |
| `docs <command>` | The page of the command: `<site>/<account>/apis/<api>/docs/<key>.md`. With `revision`: `<site>/<account>/apis/<api>/revisions/<revision>/docs/<key>.md` |
| `docs <METHOD> <path>` | The same page, for the command with that method and path template. The method is in any letter case. A command path comes first: `docs options list` is the command `options list`. When an operation is more than one command (R3a), the first one that is not hidden gives the section of R49, else the first |
| `docs <group>` | No request. The commands under the group that are not hidden: the summary and `METHOD /path`, then `<bin> docs <command>` on the next line |
| `docs` | The overview of the API: `<site>/<account>/apis/<api>.md`. At a terminal, the search box (R57) |

  `<site>` is `https://skmtc.dev`, or `<PREFIX>_DOCS_URL` when it is set
  (`<PREFIX>` as in R27).
- **R49** Above the first `## ` heading of a page, the command adds a
  section `## Command`: the usage line of the command, which it gets from
  the loaded command, and how to see its options and its request. The
  overview has no such section.
- **R50** `--outline` prints the `## ` headings of the page, one on each
  line, and then how to read one. `--section <text>` prints the first
  section whose heading starts with the text, in any letter case, down to
  the next `## ` heading. A `## ` line inside a fenced code block is not a
  heading: a fence is as CommonMark has it, with backticks or tildes. A
  heading is read with no backticks, so that a shell takes it as it is:
  ``## Response `200` `` is `Response 200`, in the outline and for
  `--section`. No such section is a usage error, and stderr lists the
  headings.
- **R51** The output is Markdown as the site sends it, with the section of
  R49. A pipe gets it as it is. A terminal gets it with styles (R58). The
  command reads no variable that an agent sets.
- **R52** Exit codes (R35): 2 for a target that is no command, no group and
  no method with a path, and stderr names a command with the same first
  word. 1 for an answer that is not 2xx, with the body on stderr. 1 too
  when the site sends the request for a page to an address that is not a
  docs page: skmtc.dev sends the page of an API that has a new name to the
  overview of the API, which is not the page of the command. A page that
  the site sends to another docs page is printed. 3 for no answer, and for
  an answer that stops before its end.
- **R53** `docs search <query>` finds the commands for a job. `search` is a
  child of `docs`, so it comes before a command or a group of the API with
  that name. `docs -- search` is that command or group, and an option of
  `docs` comes before the `--`: `docs --outline -- search issues`. Each line
  that names the docs command of such a command has the `--`: the line of
  R47, a result (R56), a list (R48) and the hint of `--outline` (R50). After
  the child, `--` starts the query: `docs search -- search engine`. `docs`
  has no `help` child, so `docs help` is a command or a group of the API.
- **R54** The results, in this order. A hidden command is in none of them,
  and a command is a result once.

  1. **Title matches.** Each command whose summary is the query. Letter case
     and a full stop at the end do not count.
  2. **Word matches.** Each command where each word of the query is a word
     of the summary or of the command with its groups. A word is a run of
     letters and digits, in lower case. A shorter summary comes first, and
     equal ones keep the order of the index (R45).
  3. **Hub matches.** The results of
     `GET <api host>/v1/search/deep?q=<query>&api=<account>/<api>&limit=<limit>`,
     in the order of the hub. A result is the first command with its
     `method` and `path` that is not hidden. A result with no method or no
     path, or with no such command, is left out.

  Steps 1 and 2 send no request. The order has no weights and no score.
  `<api host>` is `https://api.skmtc.dev`, or `<PREFIX>_DOCS_API_URL` when
  it is set.
- **R55** `--limit <n>` is the most results to print. The default is 10. A
  value that is not a whole number from 1 is a usage error. The hub is not
  asked when steps 1 and 2 fill the limit. There are no pages of results.
- **R56** The output is the output of `docs <group>` (R48): for each
  result, the summary and `METHOD /path`, then `<bin> docs <command>` on the
  next line. With `--json` it is one array, as R31 prints JSON. Each item
  has `command`, `method`, `path`, `summary`, `docs` (the docs command) and
  `url` (the address of the page, as in R48). Exit codes: 0 with results
  and with none. No result prints one line on stderr, and `[]` on stdout
  with `--json`. When the hub does not answer in 10 seconds, or answers with
  an error, the command prints the results of steps 1 and 2, and one line
  about the hub on stderr. 2 for no query.

A hidden command has a page (R45), and `docs <group>` leaves it out. The
command sends no credential, so it reads the pages of a public API only.

A limit: two operations of one document can have one key by R46, as `/pets`
and `/pets/` do. skmtc.dev then gives the second one a suffix, and the
generator does not. The command of the second operation reads the page of
the first.

- **R57** The terminal mode is on when stdout and stdin are terminals, this
  is not CI, and `--plain` is not given. The check is `isNonInteractiveOrCI`
  of the base file `interactive.ts`, with stdout. No other variable turns it
  on or off. `--plain` is an option of each `docs` call, and gives the output
  of a pipe. In the terminal mode, `docs` with no target opens a search box:
  the `autocomplete` prompt of `@clack/prompts`, over the commands that are
  not hidden. A line of the box is the summary of a command, and the line in
  focus also has the command and `METHOD /path`. With no text the box has
  each command, in the order of the index. With text it has the results of
  steps 1 and 2 of R54, and the last word of the text can be the start of a
  word. The words can be in any order. Enter prints the page of the command
  in focus, as `docs <command>` does. The focus stays on a command while the
  text still matches it, as the prompt has it.
  Esc or ctrl+c exits 130 (R35).
- **R58** In the terminal mode a page, and one section of a page, have
  styles. A style changes how a line looks and nothing else: no line is
  wrapped, padded or joined. The outline (R50), a list (R48) and search
  results (R56) have no styles.

| In the Markdown | At a terminal |
| --- | --- |
| The front matter, with the empty lines after it | Left out |
| A `#` or `##` heading | Bold, with no `#` |
| A fenced code block | As it is, with no fence lines |
| `` `code` `` | With no backticks, in a color |
| `[text](address)` to the page of an operation of this API, in any revision, that a command of the program has | `text`, then its docs command in brackets: `(<bin> docs <command>)` |
| `[text](address)` to any other address | `text`, underlined, then the address in brackets, dim |
| An image, `![text](address)` | As it is |
| A table row, and any other line | As it is |

  `NO_COLOR` with a value turns the colors, the bold, the underline and the
  dim off. The rest of the table still applies. The base file
  `docs-styles.ts` has the styles, and imports nothing.
- **R59** In the terminal mode, a page, a section or a list (R48) that takes
  more rows than the terminal has goes to the pager: the program that
  `PAGER` names, else `less -R`. A line that is longer than the terminal
  counts as the rows that it takes. The command waits for the pager to
  close, and the exit code of the pager is the exit code of the command.
  Ctrl+c does not end the command before the pager ends. When the pager
  cannot start, the text goes to stdout. The outline and search results
  never go to the pager. On Deno the pager needs `--allow-run`.

Not in v1: a question to the docs (skmtc-hub#5644).

## 6. Output layout

### 6.1 Generated files

The layout follows `cf`: one file for each command, and one index file for
each group. Each index file imports only its direct children.

```
@/cli/
  index.generated.ts                    `cli`: the root command, with its global options, top-level groups and root commands
  docs.generated.ts                     `docsCommand`: the `docs` command, with one page for each command (R45). Only with the `docs` setting
  d1/index.generated.ts                 group `d1`: its commands and subgroups
  d1/query.generated.ts                 command `d1 query`, with its gen-zod params schema
  d1/time-travel/index.generated.ts     group `d1 time-travel`
  d1/time-travel/restore.generated.ts   command `d1 time-travel restore`
```

The program's file has the same name as every group's: `index.generated.ts`.
Identifiers end in their kind, so a command never shares a name with a group
or with the program: `d1QueryCommand`, `d1Group`, `cli`.

All imports are static in v1, so `cli` loads every command file. `cf` loads a
top-level group only when it is called (`() => import('./d1/index.js')`).
That needs dynamic imports (§8, gap 1).

`d1/index.generated.ts`, as M1 writes it:

```ts fragment
import {Command} from 'commander'
import {d1ListCommand} from '@/cli/d1/list.generated.ts'
import {d1GetCommand} from '@/cli/d1/get.generated.ts'
import {d1TimeTravelGroup} from '@/cli/d1/time-travel/index.generated.ts'

export const d1Group = new Command('d1')
  .description('D1 databases.')
  .configureHelp({ sortSubcommands: true })
  .addCommand(d1ListCommand)
  .addCommand(d1GetCommand, { hidden: true })
  .addCommand(d1TimeTravelGroup);
```

`d1/list.generated.ts`, as M1 writes it. M2 adds two calls:
`.exitOverride(exitOnCommanderError)` after the description, and, last,
`.action(function () { return runAction(async () => { ... }) })`. The action
is code. It checks the values with the gen-zod schema of the parameters
(R36), reads the body and checks it with the gen-zod schema of the body, and
gets the request from the operation's request function in `@/sdk/`, which
`@skmtc/gen-sdk` writes. Then it prints the request (`--dry-run`), or sends it
and prints the response. `api`, with the base URL and the credentials, is the
SDK's `@/sdk/api.generated.ts`:

```ts fragment
import {Argument, Option, Command} from 'commander'
import {parseInteger} from '@/cli/lib/parse.ts'
import {printSchema} from '@/cli/lib/schema.ts'
import {z} from 'zod'

export const D1ListCommandParams = z.object({account_id: z.string(), name: z.string().optional(), page: z.number().int().optional(), ...});

export const d1ListCommand = new Command('list')
  .summary('[beta] List D1 Databases')
  .description('List D1 Databases')
  .addArgument(new Argument('<account-id>', ''))
  .addOption(new Option('--name <value>', 'A database name to search for.'))
  .addOption(new Option('--page <value>', 'Page number. (default: 1)').argParser(parseInteger))
  .addOption(new Option('--order <value>', 'Sort order.').choices(["asc","desc"]))
  .option('--dry-run', 'Print the request and send nothing.')
  .option('--schema', 'Print the request this command sends, and exit.')
  .on('option:schema', () => printSchema({"command":"d1 list","method":"GET",...}))
  .addHelpText('after', '\nRuns: GET /accounts/{account_id}/d1/database\nTo see the request, run: fixture-api d1 list --schema');
```

Commands and groups are added in the order they arrive (document order).
`sortSubcommands` sorts them by name in help (R37).

### 6.2 Base files

Code that has nothing to do with the API is not generated. It is copied from
`cf`'s `packages/cli/src/lib`, adapted, and kept in the project as base files:
"the hand-authored app tree the generated code imports" (`skmtc push
--base-files`). `cf` is licensed MIT or Apache-2.0, so each copy keeps `cf`'s
license notice.

| Base file | Does | Adapted from `cf` |
| --- | --- | --- |
| `@/cli/lib/run.ts` | `runAction` runs the action of a command, and gives each error its exit code (R35) | the generated handlers in `src/commands/_generated/` |
| `@/cli/lib/values.ts` | `contextValue` reads a context parameter from its global option, then its environment variable (R8). `chooseScope` gives the scope and its id (R8a). `checkArgs` checks the values with the params schema (R36) | the generated handlers in `src/commands/_generated/` |
| `@/cli/lib/problems.ts` | Writes each problem the params or body check finds in cf's words (R36) | the messages of cf's generated commands, and `src/lib/schema-flags.ts` |
| `@/cli/lib/request.ts` | Changes the SDK's request for the command line: `withSecrets` masks the sensitive parameters (R23), `encodedAs` writes the body in the media type of `--content-type` (R20), `withParts` puts a raw body in a form with its part options (R19a) | a stand-in |
| `@/sdk/lib/request.ts` | The SDK's base file, which `@skmtc/gen-sdk` names. Fills the path (R9), writes the query, adds headers and credentials from the environment (R28 to R30), keeps a masked copy for `--dry-run`, sends | `src/api/client.ts`, `fetch.ts`, `path.ts` |
| `@/cli/lib/output.ts` | JSON output, indented on a TTY (R31 to R34). A body is printed as it is | `src/lib/output.ts` |
| `@/cli/lib/exit.ts` | Exit codes (R35), and `exitOnCommanderError` for commander's usage errors | `src/lib/cli-exit.ts` |
| `@/cli/lib/progress.ts`, `osc-progress.ts`, `interactive.ts`, `args.ts` | The spinner with a timer on stderr, OSC 9;4 terminal progress, the TTY and CI check, `--quiet` | the same files in `src/lib/` |
| `@/cli/lib/parse.ts` | Reads option values: numbers, repeatable lists, JSON and `@file` (R11). `parseJsonOrText` takes text that is not JSON as a string. A value that does not parse is a usage error. `parseFilePath` gives the path of a multipart file, and a path with no file is a usage error | a stand-in. `parseFilePath` follows `readFileForFlag` in `src/lib/input-validation.ts` |
| `@/cli/lib/schema.ts` | `--schema` output (R39) | a stand-in |
| `@/cli/lib/body.ts` | `readBody` reads `--body` (inline, `@file` or `-` for stdin), the whole body (R16). Without it, the field options build the body, each at its path (R17). It reads each file option into a file, and checks the body with its schema (R36). `readRawBody` reads a raw body from a file or stdin (R19). The SDK encodes the body. A required body with no input is a usage error | `src/lib/body-parser.ts`, `input-validation.ts` |
| `@/cli/lib/docs.ts` | `DocsProgram`, the `docs` command (§5.11): finds the page of a target, fetches it, adds the command's section, and cuts it for `--outline` and `--section`. `docs search` (R53 to R56). The search box and the pager of the terminal mode (R57, R59) | Not from `cf`. After `stripe docs` |
| `@/cli/lib/docs-styles.ts` | The styles of a docs page at a terminal (R58). It imports nothing | Not from `cf` |
| `@/cli/lib/prompt.ts` | Asks y/N before a command that needs confirmation sends its request (R21, R22). The action asks after the `--dry-run` check (R24). Asks for a required body option that is missing, or reads a sensitive one from piped stdin (R36) | `confirmDelete`, `promptForRequiredField` and `promptForRequiredEnumField` in `src/lib/prompt.ts`, `dialog.ts` |

Generated code imports these from fixed paths, which are constants in the
generator's `src/paths.ts`. To change a path, clone the generator.

The base files are in `base-files/src/cli/lib/` of this package, and those of
the SDK in `base-files/src/sdk/lib/` of `@skmtc/gen-sdk`. A project copies
them, and the end-to-end test copies them from there.
Each copy keeps cf's MIT notice and names the cf file it comes from.

**A response envelope.** `output.ts` prints a response body as it is. An
API that wraps each response needs its own rule, and that rule is the
project's: the project changes its copy of `output.ts`. Cloudflare's API is
one: each response has the shape
`{ success, errors, messages, result, result_info }`, and cf prints `result`,
keeps `result_info` for lists, and treats `success: false` as a failure even
with a 2xx status.

**Not taken from cf:** the response envelope, telemetry, retries and timeouts, cf's session banner,
colors in JSON output, and the auth profiles of `cf auth`.

### 6.3 Runtime

The generated code and the base files run on Node 22+ and Deno 2. They use
web APIs (`fetch`, `URL`, `FormData`, `Blob`). They use `node:` modules only
for files, stdin, the TTY, exit codes and the pager of the `docs` command
(R59). The generated code depends on
`commander` and `zod`. The base files also depend on `@clack/prompts` (the
spinner, the prompts and the search box of `docs`) and `ci-info`.

## 7. Generator structure

### 7.1 Rules for the generator code

- All logic is in producer constructors. `toString()` only reads fields that
  the constructor set. It interpolates them, and it can choose on one of them,
  for example `''` for an absent call.
- A value class (pure, no context) holds several facts about one thing: where
  a command sits, the settings of the program. A
  calculation that describes no thing is a function, named `to…` or `is…`.
  No function returns target code.
- A snippet is a part that can be absent, that repeats, that has kinds, or
  that registers an import. A call that is always there is a line in the
  template of its owner. A part of a call that is one of two texts (`<name>` or
  `[name]`) is a ternary there.
- A producer is one unit of the output that a reader can name: a command's
  summary, its options, its action. Each field is a thing in the output's
  domain, not a store of all the parts (`chain`).
- A variation is a subclass. One router function selects it once, with
  `ts-pattern`, or for a schema the router `toCliValue`. Use
  subclasses only when the kinds have different fields or behavior. When the
  only difference is one fact (`<name>` or `[name]`), use a field.
- Each call renders only itself, with no separator: `.description('...')`,
  never `\n  .description('...')`. The owner's `toString()` puts its fixed
  parts in order in a template literal, one call on each line.
- A call that can be absent and has data of its own is a `Maybe` of its
  producer: `CliDefault` holds a value, `CliNegation` a name. The owner
  builds it in its constructor and writes the field in `toString()`, with
  no test there: `nothing` renders `''`.
- A call that can be absent and is fixed text is a flag on its owner, and
  one ternary in the owner's template: `.hideHelp()`,
  `.makeOptionMandatory()`, `--text`, `--force`. A producer for text that
  is the same in each file adds nothing.
- The empty line that an absent call leaves in a template is correct code,
  and the consumer formats the output. The tests compare the output after
  `deno fmt` (`toFormatted`).
- `List` is only for a real list: items of one kind, and the document sets
  how many. Build it in the constructor (`skmtc/tostring-purity`). An absent
  item in a real list can be `undefined`, which `List` drops.
- Read the document in one value class, and apply the overrides over it with
  one statement for each setting (`ParameterDocument`, `SchemaDocument`).
  An override that the enrichment can leave out is a `Maybe`: make it one
  time (`Maybe.fromUndefined(overrides[wire])`), and read it with `map` and
  `valueOr`.
- Keep the cyclomatic complexity of each function at 10 or less.
- Each schema in the output is a gen-zod definition, from `insert`. Never
  render a schema by hand.
- Identity statics are pure functions of `(operation, enrichments, variant)`.
  Pass `variant` through.
- No `as`. No inline object types: use a named `type` with a one-line TSDoc.
  No nested ternaries. `toString` is a prototype method. Imports go only
  through `register`, including imports of base files.
- The generator writes commander code, not data for a runtime to read.
- `src/base.ts` has two bases. `CliCommandBase` is for `CliCommand`.
  `CliParentBase` is for `CliParent`, which `CliGroup` and `CliProgram`
  extend: an Index, with its place in the command tree as its params. The
  entry inserts each child into it.
- The program sets `importsMembers` to `false`. It holds its children as a
  group does, and its file imports none of them (R42).
- A command reads its place and its settings from the enrichment of its
  variant only (R0). The entry passes no options to the insert.
- `CliParent` overrides the `addDefinition` of an Index, as `Services` of
  gen-go-http does. It is the one exception to "constructor and `toString`
  only": it refuses a name that another child has (R6), and it adds the
  call of the child.
- A projection does not name a field `description`. The engine reads that
  field as the comment above the declaration. The `.description(...)` call
  of a command, a group or the program is the field `about`.

### 7.2 Composition

The engine runs the entry one time for each variant of an operation (R3a).
The entry inserts the command into the Index that holds it: its last group,
or the program when it is in no group. It reaches that Index from the
program, each group inserted into the one above:

```ts fragment
transform({ context, operation, variant }) {
  const { groups } = new CommandPlace({ operation, enrichment: enrichments.subject })
  const program = context.insert({ projection: CliProgram }).toValue()
  // With the `docs` setting: the `docs` command, a child of the program (R44).
  const docs = new ProgramSettings({ context }).docs.map((docs) =>
    program.insert({ projection: CliDocs, params: docs }).toValue()
  )

  groups
    .reduce((parent, params) => parent.insert({ projection: CliGroup, params }).toValue(), program)
    .insert({ projection: CliCommand, operation, variant })

  // The command is then also a page of the `docs` command (R45).
  docs.map((index) => index.insert({ projection: CliCommand, operation, variant }))
}
```

`CliDocs` is an Index in the Index of the program: the program adds it as
it adds a group, with `.addLazyChild({...})`, and refuses a command or a
group of the API with its name (R6). A command is a member of two Indexes:
its group, or the program, and `CliDocs`.

The first insert of a group builds it, and each later one finds it. The
engine writes the import of each child into the file of its group. A run
does not read the document's operation list or the file list. The
enrichment defaults read the operation list one time:

```
toEnrichmentDefaults (for `skmtc describe`, once for each operation)
  insert(DefaultPlaces)                     the default place of each command, with the usual clashes settled (§4.1). The first insert builds it from the operation list, and each later one finds it
  CommandDefaults, ClashNames               the `group` and the `name` of its `DefaultPlace`, and a `name` for each option whose own name is taken, as the enrichment of `main` (§4.1, R15)
transform (once for each variant in the config)
  CommandPlace                              where the command sits, from the enrichment of the variant: its groups and its name (R3, R3a, §4, §5.2)
insert(CliProgram), then insert(CliGroup) for each group of the command, top level first, each into the one above
parent.insert(CliCommand)
  CliCommand constructor
    CommandPlace                            the names, as the base read them
    the enrichment of the variant           how the command behaves (R0, R3a)
    CommandAbout                            summary, description, and the line in the parent's help
    CliRequestBody                          media types (R19); what the default media type gives: a schema and its field options (R17, R18), or a raw body
    CommandInputs                           parameters less context parameters; option names (R15); positionals (R7) and options (R10 to R13, R17)
    insert(SdkRequest)                      the operation's request function, from @skmtc/gen-sdk; only its name is kept
    CliSummary, CliDescription, CliExitOverride
    CliBodyInput                            --body (R16); --content-type for two or more media types (R20)
    CliBuiltInOptions                       --dry-run; --text for binary output; -f, --force when confirmation is needed; --schema and its handler
    CliHelpText                             epilogue, scope lines (R8a), "Runs: METHOD /path", the docs line (R47) in a Maybe, the --schema hint
    CliAction                               the action, as code:
      CommandValues, ArgsCheck              where each value comes from (R8, R8a); insert(ZodProjection, schema, name): the params schema (R36)
      SchemaBodyRead or RawBodyRead         the body, with its field options; insert(ZodProjection, ref): the body schema, which the parser makes a model (R36)
      SdkRequestCall                        the call of the SDK's request function, in SecretValues, ContentTypeChoice or RawParts when the command line changes the request
      (lines of its own template)           --dry-run (R23); the question (R21, R22)
  CliGroup constructor (once for each group)
    insert(CliProgram)                      the catalog, which the program builds
    GroupAbout                              the group's description and epilogue
  CliProgram constructor (once for each document)
    ProgramSettings, GroupCatalog           bin, version, context parameters, every group's help
    CliDocsHint                             the help line about the docs (R47), in a Maybe: nothing with no `docs` setting
  CliDocs constructor (once for each document, and only with the `docs` setting)
    its params, ProgramSettings             the `docs` setting; bin and the prefix of the variables
    its name, `docs`, and its help line     what the program reads of a child (R44)
  CliDocs.addDefinition (once for each command)
    adds the page of the command: a CliDocsPage, `.addPage({...})` with a loader
  CliParent.addDefinition (once for each child, after its constructor)
    refuses a name on the command line that another child has (R6)
    adds the call of the child: a CliChildRef, `.addCommand(...)`, in a group;
    a CliLazyChild, `.addLazyChild({...})` with a loader, in the program (R42)
```

The engine adds a child to its parent after the constructor of the child.
So a child that fails partway is never added, and no parent imports a
missing name. A name clash is an error of the run, and a run with an error
writes no file.

A command knows its own name and file before its constructor ends. Both come
from its subject (`settings.identifier.name`, `settings.exportPath`). The
base writes them from the full name in `CommandPlace`, which follows from the
operation and the enrichment of its variant. The names and files of the
command's group and of each parent group come from that `CommandPlace` too.
So the entry can insert each group before the command is built.

### 7.3 Producers

Built in M0 and M1:

| Class | Kind | The constructor | `toString` renders |
| --- | --- | --- | --- |
| `CliWords` | value class | Splits text into lower-case words (R2). Sets `kebab`, `camel`, `pascal` | not rendered |
| `CommandDefaults` | value class | The enrichment defaults of one command, as its subject enrichment (§4.1): the `group` and the `name` of its `DefaultPlace`, and the names of `ClashNames`. It builds the fields of the command as a run with only those two settings has them | not rendered |
| `DefaultPlaces` | projection with no params | The `DefaultPlace` of each operation that can have a command (`hasCommand` of `base.ts`), with the two usual clashes settled (§4.1). It is a projection so that the engine builds it one time for a document. Only the enrichment defaults insert it, and they write no file | `''`: it is never written |
| `DefaultPlace` | value class | Where the defaults put one command: the `group` and the `name` that they write for it, the `CommandPlace` of those two settings, and the parameters of the path as words | not rendered |
| `CommandPlace` | value class | Where a command sits: its groups and its name. One constructor applies R0 to each of the two: the enrichment, then `PathNaming` (§5.2). Sets the name, the groups, and the names of the groups and the command together as a file path, as the words of the command line and as an identifier. It also says whether the path makes the command an action. The base writes the identifier and the file from these, and the entry inserts each of its groups | not rendered |
| `PathNaming` | value class | The groups and the name that method and path give, and whether the command is an action (§5.2). The method names are a table, `METHOD_NAMES` | not rendered |
| `GroupPath`, `GroupChain` | value classes | A group's name, identifier, index file and catalog key, each made from the group above it. It is the params of `CliGroup`. `GroupChain` is the groups from the program down to one group. The program has no params: a run has one, and its identifier and file are constants in `paths.ts` | not rendered |
| `ProgramSettings` | value class | Applies the generator enrichment over `ProgramDocument`: the `info`. `<PREFIX>` comes from `ApiDocument` of `@skmtc/gen-sdk` | not rendered |
| `GroupCatalog` | value class | Every group's help, by the key of its `GroupPath`, from the `groups` enrichment (R37). Built once, by the program | not rendered |
| `CommandAbout`, `GroupAbout` | value classes | The summary, the description and the line in the parent's help of a command; the description and epilogue of a group. Each text is `''` when there is none | not rendered |
| `CliField` | value class | One field with its overrides (R0): `CliParameterField` over `ParameterDocument`, or `CliPropertyField`. `SchemaDocument` reads the field's schema. The option name is `toFieldWords` of `base.ts` | not rendered |
| `CommandInputs` | value class | The command's parameters, less the ones that the program fills (R8, R8a); the check that no option name is taken two times (R15); the positionals (R7) and the options (R10 to R13, R17) | not rendered |
| `CommandFields` | value class | The fields of a command, in order, and the option names that no field can have. The enrichment defaults and a run both read it | not rendered |
| `ClashNames` | value class | The `name` that the enrichment defaults give to each option whose own name is taken (R15) | not rendered |
| `toCliValue` | router function | Selects the value kind once (R11) | not rendered |
| `CliValue` subclasses | snippets | Kind, and whether the option takes a value. `CliParsedValue` registers its base-file parser | `.choices([...])`, `.argParser(parseInteger)`, or `''` for a string or a flag |
| `CliParent` | Index base | Holds the `children` `List`, the catalog and the names of its children. `addDefinition` refuses a name that another child has (R6) and adds the call of the child | through the subclass |
| `CliGroup`, `CliProgram` | Indexes | Hold their own calls as fields. The entry inserts each child into them | a template literal of the calls; the children follow, one call each: `.addCommand(...)` in a group, `.addLazyChild({...})` in the program (R42) |
| `CliChildRef` | snippet | The call of one child in its group. The engine writes the import of the child | `.addCommand(d1QueryCommand)`, or `.addCommand(d1GetCommand, { hidden: true })` |
| `CliDocs` | Index (its params are the `docs` setting) | The `docs` command: the program's name, where its docs are, and one page for each command (R45). The entry inserts it into the program, only with the `docs` setting, so it is an Index in an Index | `new DocsProgram({ bin: 'acme', api: 'acme/shop', envPrefix: 'ACME' }).addPage({...})` |
| `CliDocsPage` | snippet | The page of one command in `CliDocs`: the command, its operation, the key of its page (R46) and a loader | `.addPage({ command: 'cakes get', method: 'GET', path: '/cakes/{cakeId}', page: 'cakes/:cakeId/get', summary: '...', hidden: false, load: async () => (await import('...')).cakesGetCommand })` |
| `CliDocsLine`, `CliDocsHint` | snippets | The docs line after a command's help, and the one after the root's help (R47). Each is in a `Maybe` at the end of the line before it, and writes its own line break. So with no `docs` setting it leaves no empty line in the output | a line break, then `.addHelpText('after', 'Docs: acme docs d1 list')` |
| `CliLazyChild` | snippet | The call of one top-level child in the program: its name, its help line and a loader (R42) | `.addLazyChild({ name: 'd1', summary: '...', hidden: false, load: async () => (await import('...')).d1Group })` |
| `CliCommand` | projection | Builds the parts in §7.2 as fields | a template literal of the fields, one call on each line |
| `CliArgument` | snippet | `CliUsage`, description and value | `.addArgument(new Argument('<database-id>', '...'))` |
| `CliOption` | snippet | `CliFlags`, the help text (`CliOptionHelp`), the value, and the calls on `new Option(...)`. The field `defaultValue` is a `Maybe` of a `CliDefault` (`.default(...)`, when the option has a default to send). The fields `mandatory` and `hidden` are flags: the template writes `.makeOptionMandatory()` and `.hideHelp()` with one ternary each. The field `negation` is a `Maybe` of a `CliNegation`: `nothing` unless the option is a boolean whose default is `true` | `.addOption(new Option('--page <value>', '...').argParser(parseInteger))` |
| `CliFlags` | snippet | The long name, the short letter if there is one, and whether the option takes a value | `-z, --zone <value>` |
| `CliCalls` snippets | snippets | `CliSummary`, `CliDescription`, `CliHelpAfter`, `CliExitOverride`, `CliGlobalOption`. The calls that are always there (`new Command(...)`, `.version(...)`, `.configureHelp(...)`, `--dry-run`, `--schema`) are lines in the template of their owner | one call each |
| `CliBuiltInOptions` | snippet | `--dry-run` (R23), `--text` (R33a), `-f, --force` (R22) and `--schema` (R39). The fields `text` and `force` are flags: the output is binary, and the command asks. The template writes each option with one ternary | a template literal of the calls |
| `CliSchemaHandler` | snippet | The handler builds the `--schema` data from the `CliArgument` and `CliOption` producers and registers `printSchema` | `.on('option:schema', () => printSchema({...}))` |
| `CliHelpText` | snippet | The epilogue, one line for each scope parameter (R8a), the request line, the docs line (R47) in a `Maybe`, and the `--schema` hint (R38) | a template literal of `.addHelpText('after', ...)` calls |

Built in M2:

| Class | Kind | The constructor | `toString` renders |
| --- | --- | --- | --- |
| `CliAction` | snippet | Holds the parts of the action: the scopes, the `ArgsCheck`, the body read, the request, the paths of the sensitive body properties (`masked`, a `Maybe` of `MaskedBodyPaths`, R23), the `--text` argument of `printResponse` (`text`, a flag) and the confirmation sentence (R21). Selects the body read by the kind of the body that the SDK sends. Registers `runAction`, `withProgress`, `printDryRun`, `printResponse`, `confirmRequest` when the command asks, and the SDK's `api`, `buildRequest` and `sendRequest` | `.action(function () { return runAction(async () => { ... }) })` |
| `CommandValues` | value class | Where the command gets the value of each parameter: a positional, an option or a scope's value (`ValueSource`; `ScopeChoice`, R8a), or a context parameter (`ContextValue`, R8) | not rendered |
| `ArgsCheck` | snippet | Inserts the gen-zod params schema (R36). Holds the values and the name of each on the command line | `const args = checkArgs({schema: Params, values: {...}, names: {...}})` |
| `SdkRequestCall` | snippet | The checked values by location, as the SDK's `OperationArgs` gives them, and the body | `getApiDatabasesRequest({path: {...}, query: {...}, body})` |
| `SecretValues`, `ContentTypeChoice`, `RawParts` | snippets | Each holds a request and what the command line changes in it: the sensitive parameters (R23), the other media types of `--content-type` (R20), the part options of a raw body (R19a) | `withSecrets(<request>, [...])`, `encodedAs(<request>, options.contentType, {...})`, `withParts(<request>, {...})` |
| `CliExitOverride` | snippet | Registers `exitOnCommanderError` | `.exitOverride(exitOnCommanderError)`, on every command, group and the program |

Built in M3:

| Class | Kind | The constructor | `toString` renders |
| --- | --- | --- | --- |
| `BodyMediaTypes`, of `@skmtc/gen-sdk` | value class | The media types of the body that the SDK can encode, each with its kind (R19), the default type, the first JSON type (R20), and the raw type next to it, if any. `supported` is `false` when the operation has a body and the SDK can encode none of its media types. It reads no schema, so `isSupported` of the entry asks it | not rendered |
| `CliRequestBody` | value class | The body of the operation: the SDK's `BodyMediaTypes`, `required`, and the content of the default type. `SchemaBodyContent` has the schema and its field options, one `PropertyOptions` for each property. `RawBodyContent` has a raw body, and the parts of its `RawForm` as field options (R19a). An operation with no body gives nothing. A property with a parameter's name gives no field option, and a body that is not an object gives none (R18). A media type of no known kind makes the operation unsupported | not rendered |
| `PropertyOptions` | snippet | The options of one body property, as lines of the command: none (`PropertyOption` decides if a property can have options: not `readOnly`, a name that can be a flag segment, and no `option: false`, R17e), those of each property inside a flattened object (to four levels, R17), or one option. A union is one option (R17a). It holds the fields and the options for the other parts of the command and for the enrichment defaults. The defaults build it too, in the file that method and path give the command: they write no file. The action reads the same tree for the body that it builds (`BodyFields`) | lines of `.addOption(...)` |
| `CliPropertyField` | value class | One property as a field, with its path in the body (`wirePath`). The `properties` override (R0) gives its name and `sensitive`. A field option is never mandatory, because `--body` can carry its value | not rendered |
| `CliBodyInput` | snippet | Holds `CliBodyOption`, with the `--body` help for the body kind, and `CliContentTypeOption`, with the media types and the default. Each gives `''` when the operation has no body that the CLI can build, or one media type only | `.option('--body <value>', ...)`, `.addOption(new Option('--content-type <value>', ...).choices([...]).default(...))` |

`SchemaBodyRead` writes how the action reads a JSON, form or multipart body:
`readBody` with the field options in the shape of the body (`BodyFieldGroup`,
`BodyFieldOption`) and the gen-zod schema of the body. A `BodyFieldOption`
holds one field: a `BodyOptionCall`, inside a `MarkedField` or an
`AskedField` for each mark that applies. The
schema is the one of the SDK's `OperationBody`, so the checked body has the
type that the request function takes. `RawBodyRead` writes `readRawBody` for a
raw body. `CliSchemaHandler` adds the media types and `required` to
`--schema`, or `"body": null`.

A singleton is a projection with no subject, such as `CliProgram`. The first
`context.insert({ projection, params })` builds it, and each later one finds
it. Nothing changes it after construction.

### 7.4 Sketches

These sketches predate M0 and M1. The source in `src/` is now the reference:
where the two differ, the source wins. In particular, `CliGroup` and
`CliProgram` extend `CliParent`, each producer puts its fields in order in a
template literal (§7.1), and no part renders a separator.

These sketches show the shape. M0 checks each signature with
`deno doc jsr:@skmtc/core@0.37.0 <Symbol>`.

`src/base.ts`: one projection base.

```ts fragment
export const CliCommandBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments, variant }) =>
    withVariant(new CommandPath({ operation, enrichments }).commandIdentifier, variant),
  toIdentifierType: () => ({ type: 'variable' }),
  toExportPath: ({ operation, enrichments }) => new CommandPath({ operation, enrichments }).commandFile,
  toEnrichmentSchema
})
```

`CliCommand`: the end of the constructor. The command adds itself to its
group, as a gen-msw route adds itself to its list.

```ts fragment
export class CliCommand extends CliCommandBase {
  // ...the fields of the parts in §7.2

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const commandPath = new CommandPath({ operation, enrichments: settings.enrichments })

    // ...build arguments, options, request, schema and action; insert the params schema

    const group = commandPath.group
    const found = context.findDefinition({ name: group.identifier, exportPath: group.indexFile })
    const parent = found?.value instanceof CliGroup ? found.value : defineAndRegister(context, {
      identifier: createVariable(group.identifier),
      value: new CliGroup({ context, path: group }),
      destinationPath: group.indexFile
    }).value

    parent.addCommand(new CliChildRef({
      context,
      cliName: commandPath.name,
      identifier: settings.identifier.name,
      exportPath: settings.exportPath,
      destinationPath: group.indexFile,
      hidden: commandPath.settings.hidden
    }))
  }
}
```

`CliGroup`: an accumulator. Its constructor does the same for its parent. A
top-level group's parent is `CliProgram`, so `GroupPath.toParent()` returns a
`GroupPath` or a `ProgramPath`, and each one builds its own producer.

```ts fragment
/** Arguments for {@link CliGroup}. */
type CliGroupArgs = {
  context: GenerateContextType
  /** The group's place in the command tree. */
  path: GroupPath
}

/** One group: its own commands and its subgroups. Each child adds itself. */
export class CliGroup extends TsSnippet {
  name: CliWords
  description: CliText
  commands: List<CliChildRef[], '\n  ', 'none'>
  groups: List<CliChildRef[], '\n  ', 'none'>
  childNames: Set<string>

  constructor({ context, path }: CliGroupArgs) {
    super({ context })

    this.name = path.name
    this.description = new CliText({ context, text: path.description })
    this.commands = new List([], { separator: '\n  ', bookends: 'none' })
    this.groups = new List([], { separator: '\n  ', bookends: 'none' })
    this.childNames = new Set()

    this.register({
      imports: { commander: ['Command'] },
      destinationPath: path.indexFile
    })

    const parentPath = path.toParent()
    const found = context.findDefinition({ name: parentPath.identifier, exportPath: parentPath.indexFile })
    const parent = found?.value instanceof CliGroup || found?.value instanceof CliProgram
      ? found.value
      : defineAndRegister(context, {
        identifier: createVariable(parentPath.identifier),
        value: parentPath.toProducer(context),
        destinationPath: parentPath.indexFile
      }).value

    parent.addGroup(new CliChildRef({
      context,
      cliName: `${path.name}`,
      identifier: path.identifier,
      exportPath: path.indexFile,
      destinationPath: parentPath.indexFile,
      hidden: false
    }))
  }

  addCommand(child: CliChildRef): void {
    invariant(!this.childNames.has(child.cliName), `'${child.cliName}' is already a child of '${this.name}'`)
    this.childNames.add(child.cliName)
    this.commands.values.push(child)
  }

  addGroup(child: CliChildRef): void {
    invariant(!this.childNames.has(child.cliName), `'${child.cliName}' is already a child of '${this.name}'`)
    this.childNames.add(child.cliName)
    this.groups.values.push(child)
  }

  override toString(): string {
    return `new Command('${this.name}')
  .description(${this.description})
  .configureHelp({ sortSubcommands: true })
  ${this.commands}
  ${this.groups}`
  }
}
```

`CliChildRef`: one `.addCommand(...)` in its parent. Its constructor registers
the import that the name needs.

```ts fragment
/** Arguments for {@link CliChildRef}. */
type CliChildRefArgs = {
  context: GenerateContextType
  /** The child's name on the command line, for the R6 check. */
  cliName: string
  /** The child's identifier in its own file. */
  identifier: string
  /** The child's own file. */
  exportPath: string
  /** The parent's file, which imports the child. */
  destinationPath: string
  /** Whether help leaves the child out. */
  hidden: boolean
}

export class CliChildRef extends TsSnippet {
  cliName: string
  identifier: string
  /** Whether the parent's help leaves the child out. */
  hidden: boolean

  constructor({ context, cliName, identifier, exportPath, destinationPath, hidden }: CliChildRefArgs) {
    super({ context })

    this.cliName = cliName
    this.identifier = identifier
    this.hidden = hidden

    this.register({ imports: { [exportPath]: [identifier] }, destinationPath })
  }

  override toString(): string {
    return `.addCommand(${this.identifier}${this.hidden ? ', { hidden: true }' : ''})`
  }
}
```

`CliOption`: the constructor selects the value kind once. `wireName` and
`location` are not rendered here: `CliRequest` and `CliSchema` read them to
put the option's value in the right place of the request.

```ts fragment
/** Arguments for {@link CliOption}. */
type CliOptionArgs = {
  context: GenerateContextType
  /** The parameter or body property that the option sets, with its override. */
  field: CliField
}

export class CliOption extends TsSnippet {
  /** `'--sql <value>'`, with a short letter when the override has one. */
  flags: CliFlags
  wireName: string
  location: CliLocation
  description: CliText
  value: CliValue
  /** `.makeOptionMandatory()`, `.default(...)`, `.hideHelp()`: each present only when the field says so. */
  modifiers: List<CliOptionModifier[], '', 'none'>

  constructor({ context, field }: CliOptionArgs) {
    super({ context })

    this.flags = new CliFlags({ context, name: field.name, short: field.short, takesValue: field.takesValue })
    this.wireName = field.wireName
    this.location = field.location
    this.description = new CliText({ context, text: field.description })
    // Each modifier class renders '' when the field does not need it.
    this.modifiers = new List([
      new CliMandatory({ context, required: field.required }),
      new CliDefault({ context, value: field.defaultValue }),
      new CliHideHelp({ context, hidden: field.hidden })
    ], { separator: '', bookends: 'none', skipEmpty: true })
    this.value = match(field.schema)
      .with({ type: 'string', enums: P.array(P.string) }, ({ enums }) => new CliEnumValue({ context, values: enums }))
      .with({ type: 'string' }, () => new CliStringValue({ context }))
      .with({ type: P.union('integer', 'number') }, ({ type }) => new CliNumberValue({ context, integer: type === 'integer' }))
      .with({ type: 'boolean' }, schema => new CliBooleanValue({ context, defaultValue: schema.default }))
      .with({ type: 'array' }, schema => new CliListValue({ context, items: schema.items }))
      .otherwise(() => new CliJsonValue({ context }))
  }

  override toString(): string {
    return `.addOption(new Option(${this.flags}, ${this.description})${this.value}${this.modifiers})`
  }
}
```

`CliField` is the value class that merges a parameter (or body property) with
its overrides by R0. It decides `choices`, `array` and `fromFile` before
`CliOption` selects the kind. So `CliOption` does not know which source gave
a value.

### 7.5 Errors

Parsing reads external data, so it tolerates faults. Generation runs the
generators' own code over a parsed document, so an error there is a bug or a
clash to resolve, not data to tolerate. The project's core copy works this
way (decided 2026-11-09):

- Each command that throws is still caught, logged, and recorded as `error`
  in the manifest, so one run shows every command that failed.
- When the generators finish, any such error fails the run (`RUN_FAILED`),
  and the run writes no files.
- Name clashes (R5, R6, and two model files that differ only in case) are
  errors. Each message says what to rename.

## 8. Engine fit and gaps

The tree uses only engine paths that stock generators already use: `insert`
for an operation, a model and a schema, and the gen-msw projection with no
subject (`context.insert({ projection }).toValue()`, then `add`).

1. **Dynamic imports: done (2026-11-09).** `register` writes header imports
   only; a dynamic import is a snippet, `TsDynamicImport`, in the project's
   lang-typescript copy. It renders `import('<module>')` where it stands,
   with the module text a header import gets (`toRenderedModule`). R42 uses
   it for the program's children. `deno check bin.ts` still type-checks
   every child: it follows a dynamic import whose module is a string.
2. **The request check uses stock gen-zod and gen-typescript.** The
   generator inserts the schema of a body from `@skmtc/gen-zod`, and its
   type from `@skmtc/gen-typescript`. It does not keep clones of them.
   - A file: `@skmtc/gen-sdk` sets the format `binary` to `z.file()` in
     gen-zod and to `Blob` in gen-typescript. Each of the two keeps its
     formats in one map for the process, so the setting applies to each
     generator of the run. skmtc/skmtc#806 has the change that makes the
     parser decide which string is a file.
   - Names: two `refName`s that get one name in camelCase
     (`stream_watermarkAtUpload`, `stream_watermark_at_upload`) are in one
     file, and the engine gives the second a counter.

   Open: gen-zod writes one schema for a model, with its `readOnly`
   properties. A `readOnly` property that is also in `required` refuses a
   correct request. The command has no option for such a property, so the
   user cannot send it. skmtc/skmtc#807 has the change: a request form and a
   response form of a model.

   A union body that matches no member names the closest member's problems
   (R36, `3578eac`).
3. **One operation, several commands.** An alias needs more than one
   definition for each subject: Forge makes one command for each alias, in
   place of the operation's own. Each alias is a variant, which the
   consumer writes in the config. The engine runs the operation one time
   for each variant of the config. The base writes the projection's name
   and path from the `CommandPlace` of the variant. A command of an
   operation without aliases is the variant `main`, and gets its
   `CommandPlace` and its settings the same way. Done (R3a). In
   Cloudflare's document (release `8340c3b1`) 44 operations have one alias
   and one has four (`workflows instances pause`, `resume`, `terminate`,
   `restart`, each with its own `status`).
4. **Variants.** CLI names come from words, not from identifiers. So a second
   variant with no `name` and no `group` of its own has the same command
   path as `main`, and the run fails (R5).

## 9. Milestones

| Step | Time | Done when |
| --- | --- | --- |
| M0 Spike (done) | 1 hour | A fixture with 4 operations in a group and a subgroup proves: (a) a command gets or creates its group, and each group its parent, up to `CliProgram`; (b) each index file imports only its direct children; (c) the zod params schema is in the command file; (d) a name clash fails only its subject (R6) |
| M1 Tree and help (done) | 1 day | The settings (R0, §4), names (R3), positionals (R7, R8), query and header options (R10 to R15), group help (R37), command help (R38), `--schema` (R39, R40), hidden commands, availability labels, epilogues, and `--force` on commands that ask first. `--help` works at each level, in a generated CLI that type-checks (`deno task test:e2e`) |
| M2 Requests (done) | 1 day | The `cf` base files for request, output, exit codes and the spinner (§6.2). `CliAction`, `CliRequestData`, `CliApi`, `CliExitOverride`. Base URL (R26), credentials (R28 to R30), `--dry-run` (R23), output and exit codes (R31 to R35), zod parameter checks (R36). End to end against a mock API |
| M3 Bodies (done) | 1 day | The body base file (§6.2). `CliRequestBody`, `CliPropertyField`, `--body` (inline, `@file`, stdin), JSON, form, multipart and raw bodies, `--content-type`, and `fromFile` on body properties. End to end against a mock API |
| M4 Safety (done) | half a day | The confirmation prompt and refusal (R22, exit code 4), `--force`, and no question on `--dry-run` (R24). Sensitive values print as `<redacted>` since M2 (parameters) and M3 (body). Hidden, availability, epilogue and the `--force` option came in M1 |
| M5 SDK (done) | not timed | The request is the SDK's. Each command inserts the operation's request function from `@skmtc/gen-sdk`, and its action is code that calls it. `CliRequestData` and `CliApi` of M2 are gone, with the `run` base file that read them. The settings `envPrefix`, `auth` and `security` are the SDK's. The end-to-end tests pass with no change to what they expect |

## 10. Tests

- **Engine tests** run `toArtifacts` over fixtures, as the skmtc-model
  skeleton tests do:
  - One file for each command and one index file for each group. Each params
    schema is defined once.
  - Each index file imports only its direct children, each once.
  - A group with no commands of its own (only subgroups) still has an index
    file.
  - Import headers: `commander`, `zod`, and the base files at their fixed
    paths. No generated file holds code from a base file.
  - Unsupported operations are absent, not failed. An R5 or R6 collision
    fails the run, and the manifest records which command failed.
  - The enrichment defaults settle each of the two usual collisions
    (§4.1), and a run with them in its config writes each command.
  - Each setting in §4 changes the output from its enrichment.
  - R0: the defaults and a run read no vendor key of the document.
- **Golden output** for one small fixture, as pinned strings.
- **End-to-end tests** generate into a temporary folder that already has the
  base files, run `deno check`, then run commands:
  - `--help` text at each level.
  - `--schema` with no positionals prints JSON and exits with code 0.
  - `--schema` and `--dry-run` give the same method and path.
  - `--dry-run` request JSON for each media type in R19.
  - Against a local `Deno.serve` mock: success (0), a 404 (1), a bad enum
    value (2), a refused confirmation (4).
- **Fixtures**: `enriched.json` with a `skmtc.config.json` that sets each
  setting, `plain.json` (names from method and path), `clashes.json` (R5,
  R15, R18), `bodies.json` (R19), `security.json` (R28).
- **Acceptance** on a real document: the `d1` operations of the Cloudflare
  spec, with the settings that its project writes from the `x-forge-*`
  keys. The `d1` group lists `create`, `delete`, `edit`, `export`, `get`, `import`, `list`,
  `query`, `raw` and `update`, with the positional `<database-id>`, as
  `cf d1 --help` does.

## 11. Decisions

### Decided

1. **Commands are commander code.** Producers render commander code. Nothing
   reads command data at run time to build commands, so there is no `mount`.
2. **Code that is not about the API is base files.** It is copied from
   `cf`'s `src/lib` and adapted (§6.2). It is not part of the generator.
3. **`--schema` on each command** (R39), not a `schema <command path>`
   command with a catalog.
4. **Static imports in v1.** Dynamic imports are a later engine addition.
5. **The base files stay project base files** (`skmtc push --base-files`).
   Skmtc generates code from an OpenAPI document. Code that the document
   does not change is static, so the generator does not write it. The
   owner decided this on 2026-11-10.
6. **The package name is `@skmtc/gen-cli`**, in `.skmtc/cli/gen-cli/`. The
   owner decided this on 2026-11-10. Before, it was
   `@skmtc/gen-commander-fetch-zod`, after the stock pattern of library,
   transport and validator. The generator ID in `skmtc.config.json` is the
   package name.

7. **The `docs` command has an index of the pages.** Decision 3 has
   `--schema` on each command and no catalog of the commands. The index of
   §5.11 lists each command, for two uses that `--docs` on each command
   cannot give: a search result names an operation, and the program prints
   it as a command; and a page shows its command. Each member is code with
   a loader, as a lazy child of the program is (R42), and it builds no
   command (decision 1). The owner agreed to the index on 2027-01-01, as
   the design that is best for the users of the program.
8. **The docs pages are fetched.** The program reads them from skmtc.dev
   when it runs, as Stripe's CLI reads its pages. The generator does not
   write them, and does not insert from `@skmtc/gen-md-docs`. The owner
   decided this on 2027-01-01.

### Open

None.
