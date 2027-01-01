# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Before you write or change a generator

1. **Load the `skmtc-generator` skill and follow it.** It is in the `skmtc`
   repo at `deno/docs/skills/skmtc-generator/`. In a harness that loads no
   skills, read its `SKILL.md`. Do this before a sketch, a ticket or a line of
   code.
2. **Open the twin.** The same class in another package already does the job.
   Copy its shape, names and order.
3. **Render what the parser gives.** A new schema type is one class and one
   router case in each package. Add no function that inspects, repairs, merges
   or compares schemas, and copy no helper file between packages.
4. **A stock generator is an example with sensible defaults.** A rare or
   broken document is the work of whoever clones the generator, or of a parser
   setting. It is not a reason to add code here.
5. **Finish with the skill's `references/finish.md`.** Its
   `scripts/complexity.ts` exits 0 for each package you changed, and your
   report lists each function you added outside a class, with its reason.

Review a generator PR: read `CODING_STANDARDS.md`.

Add an output language: read `deno/docs/contributing/add-a-language.md` in
the `skmtc` repo.

## Commands

### Type Checking
```bash
deno check **/*.ts
```

### Formatting
```bash
deno fmt
```

### Linting
```bash
deno lint
```

Change the `jsr:@skmtc/lint-plugin` version in the root and every member in
one change: two versions register the plugin `skmtc` twice, and `deno lint`
stops.

The complexity of a function: `skmtc/complexity` in `deno lint` is the source
of truth. The skill's `scripts/complexity.ts` and `deno task quality` give
the same count.

### Testing
Run tests for a specific generator:
```bash
cd gen-[generator-name] && deno task test
```

Or run the `test` task of every member from the root:
```bash
deno task test
```

The root tasks find the members themselves: `test` runs
`deno task --filter '@skmtc/*' test`, and `check` runs
`deno check 'gen-*/mod.ts'`. A new generator needs no change to them.
The filter matches each member by its name, and not the root, which has
none, so the root `test` does not call itself.

### Test documents
The OpenAPI documents that the tests run over are in
`test-support/documents/`. Its `README.md` lists each document and the
generators that use it. Put a new document there, and not in the `test/`
folder of a generator. A small document for one test stays in its test file.

Before you add a document, use the Cake Shop documents:

- A test of a plain part of OpenAPI runs on Cake Shop Main
  (`cakeShopMainDocument` of `@skmtc/test-support`).
- A test of a part that Main does not have runs on one pattern of Cake
  Shop Names: `toModelPatternDocument('<id>')` gives a document with only
  the schemas of that pattern. `NAMES.md` lists the ids.
- A document of `test-support/documents/` is for what only one generator
  must handle, such as the names of its hand-written client.
- `gen-go-json` is the twin for this.

### The Cake Shop output
Cake Shop Main is the document that has each part of OpenAPI that Skmtc
supports (`@skmtc/cake-shop` on JSR, `cakeShopMainDocument` in
`test-support`). A generator has its output for that document in its
`cake-shop/` folder, and its README shows a part of it between the markers
`<!-- cake-shop:start -->` and `<!-- cake-shop:end -->`.

- `test/cakeShop.test.ts` runs the generator again. It fails when the folder
  or the README block is not what the generator writes now.
- The output is formatted with `@skmtc/format` and the default options of
  each formatter: `oxfmt` for `.ts` and `.tsx`, `gofmt` for `.go` and Ruff
  for `.py`. A file of another language is as the generator writes it.
  `toGoldenDifferences` in `test-support/golden.ts` formats the run before it
  writes or compares the folder. A file that a formatter refuses fails the
  test, and nothing is written. `test-support/test/cakeShop.test.ts` formats
  each file of the folders again and fails when one changes.
- `test/typecheck.test.ts` compiles the output before the format.
- After a change to what a generator writes, run `deno task golden` in its
  folder. It writes the folder and the README block. Commit both.
- Do not edit the folder or the block by hand.
- A model generator shows the models `Cake` and `Order`. An operation
  generator shows the operations `listCakes` and `createOrder`.
- A generator that writes nothing for one of the two operations shows the
  other one only: `gen-shadcn-form` shows `createOrder`, and
  `gen-shadcn-select` and `gen-shadcn-table` show `listCakes`.
  `gen-csharp-http` shows `createOrder`: `listCakes` has an array in the
  query with `explode: false`, which is one of its limits.
- `test/typecheck.test.ts` compiles the same output.
- `gen-typescript` and `gen-go-http` are the twins: copy their
  `test/cakeShop.test.ts`, their `golden` task and their README section.
- `gen-arktype` has no Cake Shop output. `Category` in Main refers to
  itself, and `gen-arktype` fails the run for a recursive model.
- `gen-kotlin-jackson` and `gen-kotlin-spring` have no Cake Shop output.
  They are private packages.
- `gen-sdk` and `gen-cli` are private packages too, and have the output.
  `test/run.ts` of each builds the run. `gen-cli` shows `listCakes` and
  `createOrder` as the commands `cakes list` and `orders create`, and its
  folder has the request functions that it inserts from `gen-sdk`. Their
  `deno.json` has `cake-shop/` in the `exclude` of `fmt`: the output has
  the format of `oxfmt`, and not that of `deno fmt`.
- `gen-md-docs` has the folder and the test, and no README block: the
  package has no README. `gen-md-types` has no Cake Shop output. Alone it
  writes no file, and its types are in the output of `gen-md-docs`.

### Checking the generated output
These packages have `test/typecheck.test.ts`, which checks the generated
output with real tools:

- TypeScript output: `gen-arktype`, `gen-zod`, `gen-valibot`,
  `gen-effect-schema`, `gen-typescript`, `gen-hono` and
  `gen-tanstack-query-fetch-zod`. The last one compiles its hooks and does
  not load them: TanStack Query reads `NODE_ENV`, and the loader grants no
  env.
- TypeScript output, compile only (`load: false` of `checkGenerated`):
  `gen-express`, `gen-supabase-hono`, `gen-msw`, `gen-effect-http` and
  `gen-tanstack-query-supabase-zod`. The output of `gen-msw`,
  `gen-supabase-hono` and `gen-tanstack-query-supabase-zod`, or its
  library, reads the environment when it loads. `gen-express` compiles
  against `npm:@types/express`, which has types and no code to load:
  `npm:express` has no types, and its imports are then `any` with no
  error. `gen-effect-http` is compile only as its ticket (#307) decided.
  `gen-express` and `gen-supabase-hono` have typed stubs of the services
  and the middleware that a project writes by hand, in
  `test/handwritten.ts`.
- TypeScript output with the real base files: `gen-sdk` and `gen-cli`.
  Each compiles its output for Cake Shop Main together with the files of
  its `base-files/`, and not with stubs. `gen-sdk` also loads each file.
  `gen-cli` adds the base files of `gen-sdk`, reads its imports from
  `base-files/deno.json`, and is compile only: `@clack/prompts` reads
  `TERM` when it loads. Its `deno task test:e2e` runs a generated program.
- TSX output, compile only: `gen-shadcn-form`, `gen-shadcn-select` and
  `gen-shadcn-table`. `react` maps to `npm:@types/react`, which has
  types and no code to load, and their hooks use TanStack Query, which
  reads `NODE_ENV` when it loads.
  They compile against typed stubs, not the shadcn sources: the stubs of
  `@/components/ui/` are in `test-support/handwritten.ts`, and those of the
  fields and of the data table, which a project writes, in the
  `test/handwritten.ts` of their package.
- Python output: `gen-pydantic`, `gen-httpx-pydantic` and `gen-typeddict`.
- Go output: `gen-go-json` and `gen-go-http`.
- Java output: `gen-java-jackson` and `gen-java-http`.
- Kotlin output: `gen-kotlin-jackson` and `gen-kotlin-spring`.
- Rust output: `gen-rust-serde` and `gen-rust-reqwest`.
- Blood output: `gen-blood-json` and `gen-blood-http`.
- C# output: `gen-csharp-stj` and `gen-csharp-http`.
- Erlang output: `gen-erlang-json` and `gen-erlang-httpc`.
- PHP output: `gen-php-dto` and `gen-php-guzzle`.
- Swift output: `gen-swift-codable` and `gen-swift-urlsession`.
- Scala output: `gen-scala-circe` and `gen-scala-sttp`.
- Ruby output: `gen-ruby-data` and `gen-ruby-faraday`.

```bash
cd gen-[generator-name] && deno task test:typecheck
```

The three Python packages need `python` (3.12) and `pyright` on the `PATH`,
with the packages of `test-support/python-requirements.txt`. That file
is the one place for their versions, and CI installs it. Use a virtual
environment. Make it in a folder outside the repository, and activate
it before you run the task:

```bash
python3.12 -m venv <folder>    # Windows: py -3.12 -m venv <folder>
source <folder>/bin/activate   # Windows: <folder>\Scripts\activate
pip install -r test-support/python-requirements.txt
```

If a tool or a package is missing, the task fails and names that file.

The two Go packages need `go` (1.24 or later) on the `PATH`. They run
`go mod tidy`, which needs the network the first time, then `go vet`, and
`gen-go-http` runs `go test` on its SDK against a fake server.

The two Java packages need `javac` and `java` (JDK 17 or later) on the
`PATH`, and `JAVA_CLASSPATH` set to the `jackson-annotations`,
`jackson-databind` and `jackson-core` jars (2.18 or later), with `:`
between them. They run `javac --release 17` with each lint warning as an
error. `gen-java-jackson` also reads and writes JSON with a record of two
sealed unions. `gen-java-http` also needs the `jackson-datatype-jsr310`
jar in `JAVA_CLASSPATH`: it runs its SDK against a fake server.

The two Kotlin packages need `kotlinc` (Kotlin 2.4 or later) on the `PATH`,
with a JDK 17 or later, and `KOTLIN_CLASSPATH` set to the
`jackson-annotations`, `jackson-databind` and `jackson-core` jars (2.18 or
later), with `:` between them. `gen-kotlin-spring` also needs the
`spring-web`, `spring-core` and `spring-context` jars (6.2 or later) in
`KOTLIN_CLASSPATH`. They run `kotlinc` with each warning as an error.
`gen-kotlin-spring` compiles its services, with the scaffolds of their
implementations, together with the models of `gen-kotlin-jackson`.
`kotlinc` takes some seconds for each document, so each package compiles
a few documents only.

The two Rust packages need `cargo` on the `PATH`. They run `cargo check`,
which needs the network the first time, to get the crates `serde` and
`serde_json`. `gen-rust-reqwest` also gets `reqwest` and `tokio`, and runs
`cargo test` on its SDK against a fake server.

The two Blood packages need `blood` (0.0.26 or later) on the `PATH`. They
run `blood check` on the output for each document of Cake Shop, and
`blood test`: `gen-blood-json` reads and writes JSON with its models, and
`gen-blood-http` calls its SDK against a stub of the client. It gets the
package `http`, which needs the network the first time.

The two C# packages need `dotnet` (the .NET SDK 9 or later) on the `PATH`.
They run `dotnet build` on the output, with warnings as errors, and
`gen-csharp-http` runs its SDK against a fake server with `dotnet run`.

The two Erlang packages need `erlc` and `erl` (Erlang/OTP 27 or later) on
the `PATH`. `gen-erlang-json` compiles each module, then reads and writes
JSON with them. `gen-erlang-httpc` compiles its SDK, then calls it against
a fake server.

`gen-php-dto` needs `php` (8.2 or later) on the `PATH`. It loads each
generated file, which compiles it, and reads and writes a JSON document
with the generated classes. `gen-php-guzzle` needs `composer` on the `PATH`
too. It runs `composer require` for Guzzle, which needs the network the
first time, and calls its SDK against a fake server.

The two Swift packages need `swiftc` (Swift 5.9 or later) on the `PATH`.
They run `swiftc -typecheck` on the output and the files of their
`base-files/`. Each also compiles the output with the program
`test/wire.swift` and runs it. The program checks the JSON that the models
read and write, and the requests that the client makes.

The two Ruby packages need `ruby` (3.2 or later) on the `PATH`. They run
`ruby -wc` on each file, and then load every file. `gen-ruby-data` reads
and writes JSON with the generated classes. `gen-ruby-faraday` also needs
the gem of Faraday 2 (`gem install faraday`), and calls its SDK against
Faraday's test adapter. A warning fails the task.

The two Scala packages need `scala-cli` (1.5 or later) on the `PATH`.
They run `scala-cli compile`, which needs the network the first time.
`gen-scala-circe` then runs a hand-written test of the codecs, and
`gen-scala-sttp` runs its SDK against a fake backend.

### The scorecard
`deno task scorecard <documents-dir>` runs each generator over a fixed list
of real documents, and prints one row for each generator: the runs that
failed, and for a generator with a checker, the documents whose output did
not compile. Under the table it lists why runs fail, and the level where
each fault is to be fixed: core, the language package, or the generator.

A third stage, `coverage`, says how much of a document a generator renders.
A generator that writes `unknown` for every schema passes the other two
stages.

```bash
deno task scorecard <documents-dir>            # the table
deno task scorecard <documents-dir> --check    # fails when a number is worse than the record
deno task scorecard <documents-dir> --update   # writes .scripts/scorecard.json
deno task scorecard <documents-dir> --stages run --generators gen-zod   # a quick look at one generator
deno task scorecard <documents-dir> --stages coverage                   # the coverage stage, with no tool
```

The coverage stage:

- The fixture is `test-support/coverage.openapi.json`. It has each schema
  form as a component with a name of its own, and five operations. A new
  form is a new component there. No component has a name that another
  starts with, with case and separators left out.
- A model generator runs once for each component. The document of that run
  has only that component and the components it refers to.
- An operation generator runs once for each operation. The document of that
  run keeps what the path declares for its operations.
- Thus a fault names its subject. A generator of another type (`webhook`)
  has no subject in the fixture, and the stage records nothing for it.
- Each subject has one of four states:
  - **rendered**: the generator wrote code for it.
  - **fallback**: the generator wrote a fallback type for it.
  - **failed**: the run failed. The record has the buckets of the run. A
    model generator takes every component, so a run with no file for the
    component also has this state.
  - **skipped**: an operation generator left the operation out, as a form
    generator leaves out a `GET`. The record has its name.
- The generator also runs once over the whole fixture. The record has the
  buckets of that run (`fixture`). A fault that needs two components
  together, such as two names that clash, shows only there.
- A fallback is a type that a generator writes when it has no code for a
  schema. Examples: `unknown` in TypeScript, `object` in Python, `any` and
  `json.RawMessage` in Go. Kotlin has `Any?` and `JsonNode`, Java has
  `Object` and `JsonNode`, C# has `JsonElement`, and Blood has
  `std.json.Value`.
- `gen-csharp-stj` writes no file for a component that has no C#
  declaration, such as a string or an array. The stage records such a
  component as failed. C# has no second name for a type.
- `fallbacks` in `.scripts/scorecard-setups.ts` has them as regular
  expressions, in two lists:
  - `types` has each top type of the language and of the library (`any` and
    `z.any()` too). Thus a second way to write the type is still a fallback.
  - `values` has what holds a value and not a type, such as a text in
    quotes. The stage removes these first, and then counts the types.
- The stage does not count a line of imports or a line of comments. It also
  leaves out a comment at the end of a line of code (`// …` or `# …` after
  a space).
- Each model generator must have `fallbacks`. Without them every component
  counts as rendered. The stage then stops with an error that names the
  generator.
- `NoType`, `EmptyObject` and `OpenMap` say nothing about their value, so a
  fallback is correct code for them. For each other component, a fallback
  shows a form that the generator has no code for.
- Do not compare the empty object between languages. `gen-typescript`
  writes `Record<string, never>` for it, which is no fallback type.
- **fallback types in documents** counts the same types in the output of
  each document of the compile stage. The record has one number for each
  document. The column shows their sum and the number of documents.
- Do not compare that column between generators: one writes a line for each
  type and another writes a class.
- When the compile stage runs too, it also compiles the output of the
  fixture.
- `--check` fails for each of these:
  - fewer rendered subjects;
  - a subject that is new as a fallback, as failed or as skipped;
  - a new bucket for a subject that failed before;
  - a new bucket in the run of the whole fixture;
  - a new error when the output of the fixture compiles;
  - a document with more fallback types than the record has for it.
- `--check` compares a document only with itself. The documents of the
  compile stage are the first runs that completed, so a fixed run changes
  the set.
- The stage does not measure these:
  - a part of a schema that a generator leaves out with nothing in its
    place. `gen-go-json` writes no field for the `additionalProperties` of
    `PropertiesAndMap`, and that component counts as rendered;
  - a wrong type that compiles (`string` for a form with no code);
  - a fallback type behind a local alias;
  - the content of the files of an operation generator.

- The documents are not in the repository. `.scripts/scorecard-documents.json`
  lists their paths in the folder, with a SHA-256 for each. The folder is
  the `aggregators` folder of the harvest data. `--pick <step>` writes the
  list again from a folder.
- `.scripts/scorecard-setups.ts` has what each generator needs for a first
  run, its checker and its fallback types. Add an entry there for a new
  generator.
- The compile stage needs `deno`, `go`, `blood`, `dotnet`, `python`, `pyright`, `javac`,
  `php`, `scala-cli` and `ruby` (as for `test:typecheck` above) and `kotlinc`
  on the `PATH`. `php` must be 8.3 or later, because the stage checks many
  files in one `php -l`. `ruby` needs the gem of Faraday 2. It also needs
  `SCORECARD_KOTLIN_CLASSPATH`, set to the `jackson-annotations`,
  `jackson-databind` and `jackson-core` jars with `:` between them. It needs
  `JAVA_CLASSPATH` too, set to those three jars and the
  `jackson-datatype-jsr310` jar.
  `--stages run` and `--stages coverage` need none of them.
- The compile stage of a Rust generator needs `cargo`. It builds into
  one folder, `skmtc-scorecard-cargo-target` in the temp folder of the
  system, so that `cargo` compiles the crates once. The scorecard does not
  remove it: delete it when you need the space.
- CI does not run it: CI does not have the documents. Run `--check` before
  you change core's pin or what a generator renders. Run `--update` with
  the change when a number moves.

### The table of generator by edge case
`EDGE_CASES.md` shows what each stock generator writes for each OpenAPI
edge case. `deno task edge-cases` writes it.

```bash
deno task edge-cases            # prints the page
deno task edge-cases --check    # fails when the record or the page is stale
deno task edge-cases --update   # writes .scripts/edge-cases.json and EDGE_CASES.md
```

- The cases are the sites of Cake Shop Full (`@skmtc/cake-shop`): one
  site for each edge case, with the id of the case in `x-skmtc-edge-case`.
- A site that is a component schema is a subject for a model generator. A
  site that is an operation is a subject for an operation generator. Each
  subject gets a document of its own, as in the coverage stage of the
  scorecard.
- The states are those of the coverage stage, with one more. `no file` is
  a run that completed with no file for the schema: core removed the
  schema, or the generator has no declaration for it.
- A private generator, and one with `standalone: false` in
  `.scripts/scorecard-setups.ts`, is not in the table.
- CI runs `--check` on each pull request. After a change to what a
  generator renders, or to the pin of core or of `@skmtc/cake-shop`, run
  `--update`, read the difference, and commit both files.
- Do not edit `EDGE_CASES.md` by hand.
- The README of each generator in the table links to its section of the
  page. `--check` fails for a README with no link.

### The table of generator by pattern
`NAMES.md` shows what each stock generator writes for each pattern of
Cake Shop Names. `deno task names` writes it, with the same three options
as `deno task edge-cases`.

- Cake Shop Names (`@skmtc/cake-shop`) is a valid document with the
  patterns that are hard to render, such as a property with the key
  `class`. Core parses each pattern with no issue. Its place in the
  document has the id of the pattern in `x-skmtc-pattern`.
- A model pattern is a subject for a model generator, and an operation
  pattern for an operation generator. The document of a run has only the
  schemas of that pattern.
- The states are those of the table of edge cases.
- A state says that the generator wrote code. It does not say that the
  code compiles. The compile record says that.
- CI runs `--check` on each pull request. After a change to what a
  generator renders, or to the pin of core or of `@skmtc/cake-shop`, run
  `--update`, read the difference, and commit both files.
- Do not edit `NAMES.md` by hand.

The compile record (`.scripts/names-compile.json`) says whether the output
of each pattern compiles. It is the section "Does the output compile" of
`NAMES.md`.

- `deno task names:compile` writes it. For each pattern whose run wrote a
  file, it compiles the output with the checker of the generator in
  `.scripts/scorecard-setups.ts`. A generator with no checker is not in
  the record.
- It needs the tools of the compile stage of the scorecard. CI does not
  run it, and `--check` reads the record as it is in the repository.
- The record can thus be out of date. Its section of the page gives the
  pins that it was made with. After a change to what a generator renders,
  run `deno task names:compile --generators <folder>` for that generator.
- Each pattern is one run of the checker, so a full run takes more than
  an hour. The record is written after each generator, and a run that
  stops keeps what it has.
- The output of a pattern that compiles is not shown to be correct. A
  field for the key `class` can compile and still write the wrong key to
  the JSON.

### The quality record
`deno task quality` reads the source of each generator (`src/`, test files
left out) and prints one row for each generator. The scorecard says whether
the output is correct. The quality record says how simple the source is. It
also says how close the source is to a tree of producer classes that write
code only in `toString()`.

```bash
deno task quality            # the table
deno task quality --check    # fails when the record is not equal to the source
deno task quality --update --generators gen-zod   # writes .scripts/quality/gen-zod.json
deno task quality --generators gen-zod            # one generator
```

The record is one file for each generator in `.scripts/quality/`, so two
new generators never change the same file.

The columns:

- **functions, mean, max, over 10**: complexity, by the rules of the skill's
  `scripts/complexity.ts`. The cases of a switch do not count toward `max`
  and `over 10`.
- **router**: the score of the router with its cases. A generator has one
  router: a function with a `switch (schema.type)` whose cases return
  `new …`. A function that answers yes or no about a schema is not a
  router. The record has the name of the router.
- **outside: allowed, outside: other**: functions outside a class. A static
  method is a function outside a class. The record has the name of each
  function that is not one of these allowed ones:
  - a function in `base.ts`, `enrichments.ts` or `mod.ts` at the root of
    `src`;
  - a type guard that takes an `unknown`;
  - the router;
  - a static that core calls: `schemaToValueFn`, and the three that a
    projection class overrides (`toIdentifierName`, `toIdentifierType` and
    `toExportPath`).
- **`+`, `+=`, `.join(`, `.push(`**: code built by concatenation. `.join(`
  also counts a `.reduce(` whose callback returns a string and a
  `.concat(` of a string. `.push(` counts for a string in a function that
  returns a string. It also counts onto a `string[]`, but only when a
  `.join(` in the same file puts that array together. A `string[]` with no
  `.join(` holds names and does not count. Not counted: a key (the argument
  of `.get(`, `.set(`, `.has(` or `[…]`), and a `.join(` on a `.split(`.
- **templates**: template literals that hold target code outside
  `toString()`. A template counts when it has text beside its
  interpolations (`${value}.optional()`). It also counts when it has more
  than one line with a word in it. A template inside another template
  counts in `toString()` too. A key does not count. The own text
  of a template is the text outside its interpolations. A template does
  not count when its own text is only a name or a path. `${name}Params`
  and `${a}_${b}` are names. `@/${dir}/${name}.ts` has a `/`, so it is a
  path. `${value}.optional()` and `${LIB}.Null` count.
  In `base.ts` at the
  root of `src`, a template builds a name or an export path. There, only a
  template with more than one line counts.
- **core root, core path**: imports from `@skmtc/core`, and from a path of
  its own such as `@skmtc/core/Method`. An `export … from` and an `import(`
  count too.

Rules:

- CI runs `--check` on each pull request. It fails when a number or a name
  is not the one of the record, higher or lower. When you want the change,
  run `deno task quality --update --generators <folder>` for the generator
  you changed, and commit its file.
- A generator with no record file fails `--check`. Run
  `deno task quality --update --generators <folder>` for it, and commit the
  file with the generator.
- A new generator must meet the bar. The bar is the constant `BAR` in
  `.scripts/quality.ts`:
  - a mean of 3.0 or less;
  - no function over 10;
  - no other function outside a class;
  - no concatenation;
  - no template with target code outside `toString()`;
  - no import from the root of `@skmtc/core`.
- `--check` fails when a new generator does not meet the bar. Its record
  does not change that. `--update` then prints the faults and writes
  nothing.
- The first record has 25 generators (`FIRST_RECORD`). It has each of them
  as it was, and the bar does not apply to them. None of them meets it:
  each one imports from the root of `@skmtc/core`. A new generator imports
  core by path (`@skmtc/core/…`).
- When you remove a generator, a full `--update` removes its record file.
  `--check` then fails until its name is also out of `FIRST_RECORD`. A new
  generator with an old name then meets the bar.
- The counts read the syntax only, with no types. Not counted as code: what
  is under a `throw`, and the message of `new Error(` and of `invariant(`.

### Publishing
Do not publish by hand. The `Publish` workflow runs `deno task release` on
each merge to main. See "The generator registry" below.

## The generator registry

`skmtc clone` reads the source of a generator from the generator
registry: one JSON file for each published version, in the format of a
[shadcn registry item](https://ui.shadcn.com/schema/registry-item.json).
The files are on the `registry` branch of this repository:

```
https://raw.githubusercontent.com/skmtc/skmtc-generators/registry/r/<name>@<version>.json
```

Never edit that branch by hand, and never build a file for it from
main. The Publish workflow writes it:

1. `deno task release` publishes to JSR. It lists each package that it
   publishes in the file that `RELEASED_FILE` names.
2. The next step runs `deno task registry <folder> --released <file>`.
   It builds an item for each of those versions, from the files that
   the release published, into a checkout of the `registry` branch.
3. A version file that the branch has is never changed. Thus an item
   has the source that JSR has for that version.

If that step fails, the versions of that release get no file. A later
run cannot build them, because the release bumps dependents in the
runner and commits nothing. `skmtc clone` then reads those versions
from JSR.

On each pull request, the Registry workflow runs `deno task registry`
with no `--released`. It builds an item for each public generator and
publishes nothing. These stop the build:

- an import that neither the generator's `deno.json` nor the root
  `deno.json` pins;
- a relative import that leaves the generator's folder;
- an import of a generator with no exact version, or of a private
  generator;
- a folder that does not have the name of its package.

An item holds the modules that `mod.ts` reaches, `README.md` and the
license file. It has no test file. `.scripts/build-registry.ts` has
the format.

## Demo videos

The demo GIF of a README is a recording of a terminal, made with
[VHS](https://github.com/charmbracelet/vhs). VHS runs a `.tape` file: a
script of the keys to type and the time to wait. It writes a GIF, an MP4 or
a WebM.

- **Tools.** `brew install vhs`. VHS needs `ttyd` and `ffmpeg` on the `PATH`.
  VHS 0.10.0 made `assets/demo.gif`.
- **The first tape.** `assets/demo.tape` made `assets/demo.gif` on
  2025-11-20. It drives the terminal UI of the CLI (`skmtc` with no
  arguments): it creates the project `gringotts-ui`, selects generators and
  generates from `gringotts-api/openapi.json`. That document is not in this
  repository.
- **Record.** Run `vhs <path to the tape>` in a new folder that has what the
  tape names and no `.skmtc/`. The GIF goes to the folder you run it in
  (`Output demo.gif`).
- **Settings.** Keep these in each tape, so that the videos look alike:
  `Set Shell "bash"`, `Set FontSize 32`, `Set Width 1600`, `Set Height 1000`.
- **Check the frames.** A tape does not fail when the screen is not the one
  it expects. It types on. Before you commit a GIF, look at its frames:
  `ffmpeg -i demo.gif -vf fps=1/4 frame%02d.png`.
- **Files.** Put a GIF in `assets/` at the root, with its tape beside it. For
  the video of one generator, use the name of the generator:
  `assets/gen-zod.gif` and `assets/gen-zod.tape`.
- **Links.** Link a GIF from a README with its absolute URL:
  `https://raw.githubusercontent.com/skmtc/skmtc-generators/main/assets/<name>.gif`.
  A relative `assets/demo.gif` in `gen-x/README.md` points into the package
  folder and does not load.

State on 2026-12-09, with CLI 0.22.6 on macOS:

- `assets/demo.tape` does not replay to its end. After the project name, the
  terminal UI shows "No generators found". The picker reads
  `{JSR_URL}/api/packages`, which on jsr.io lists the packages of every
  scope, 100 at a time, and none of the first 100 is a `gen-*` package.
- Each `skmtc` run starts with the line
  `Info Failed to resolve 'cmd' for allow-run: cannot find binary path`. It
  shows in a recording.
- Thus a new video cannot use the terminal UI yet. A tape that types the
  commands works without it: `skmtc init`, `skmtc install <generator>`,
  `skmtc generate`, and then `cat` of a generated file. A test recording of
  these four steps with `@skmtc/gen-typescript` completed.
- In that recording, the Petstore document
  (`https://petstore3.swagger.io/api/v3/openapi.json`) filled the screen
  with parse warnings for its `xml` properties. Use a document that parses
  with no warning.
- Without `settings.format`, the output is not formatted, so a type is one
  long line on the screen. Put `"format": [{ "formatter": "oxfmt" }]` in the
  `settings` of `skmtc.config.json` before the tape runs `skmtc generate`,
  or show a short file.

Update this state when it changes.

## Architecture

This is a Deno workspace containing multiple code generators for the Skmtc framework. Each generator transforms OpenAPI/JSON Schema definitions into specific output formats.

### Workspace Structure

The repository uses Deno workspaces with the following generators:
- `gen-typescript` - TypeScript type definitions
- `gen-zod` - Zod validation schemas
- `gen-msw` - MSW (Mock Service Worker) handlers
- `gen-shadcn-form` - ShadCN form components
- `gen-shadcn-select` - ShadCN select components
- `gen-shadcn-table` - ShadCN table components
- `gen-tanstack-query-fetch-zod` - TanStack Query hooks with fetch and Zod
- `gen-tanstack-query-supabase-zod` - TanStack Query hooks with Supabase and Zod
- `gen-supabase-hono` - Supabase with Hono server routes
- `gen-hono` - Hono server route per operation, with request and response validation (inserts gen-zod)
- `gen-effect-schema` - Effect 4 `Schema` per component
- `gen-effect-http` - Effect 4 HTTP client function per operation (inserts gen-effect-schema)
- `gen-pydantic` - pydantic model per component, in Python (`@skmtc/lang-python`)
- `gen-typeddict` - `TypedDict` per component, in Python: types only, with no library (`@skmtc/lang-python`)
- `gen-httpx-pydantic` - Python SDK: a resource class per tag with a method per operation (uses gen-pydantic's router)
- `gen-go-json` - Go type per component, for `encoding/json` (`@skmtc/lang-go`)
- `gen-go-http` - Go SDK on `net/http`: a service per tag with a method per operation (uses gen-go-json's router)
- `gen-java-jackson` - Java record for each component, for Jackson (`@skmtc/lang-java`)
- `gen-java-http` - Java SDK on `java.net.http.HttpClient`: a service class for each tag with a method for each operation (uses gen-java-jackson's router)
- `gen-rust-serde` - Rust struct or enum for each component, for serde (`@skmtc/lang-rust`)
- `gen-rust-reqwest` - Rust SDK on reqwest: one client with an async method for each operation (uses gen-rust-serde's router)
- `gen-blood-json` - Blood struct or enum for each component, for `std.Json` (`@skmtc/lang-blood`)
- `gen-blood-http` - Blood SDK on the package `http`: a service for each tag with a function for each operation (uses gen-blood-json's router)
- `gen-csharp-stj` - C# record for each component, for `System.Text.Json` (`@skmtc/lang-csharp`)
- `gen-csharp-http` - C# SDK on `HttpClient`: a service for each tag with a method for each operation (uses gen-csharp-stj's router)
- `gen-erlang-json` - Erlang module for each component: its type, and `decode/1` and `encode/1` on the `json` module of OTP (`@skmtc/lang-erlang`)
- `gen-erlang-httpc` - Erlang SDK on `httpc`: a module for each tag with a function for each operation (inserts gen-erlang-json)
- `gen-php-dto` - PHP class or backed enum for each component, with `from` and `JsonSerializable` and no library (`@skmtc/lang-php`)
- `gen-php-guzzle` - PHP SDK on Guzzle 7: a service for each tag, a method for each operation (uses gen-php-dto's router)
- `gen-swift-codable` - Swift `Codable` struct or enum for each component (`@skmtc/lang-swift`)
- `gen-swift-urlsession` - Swift SDK on `URLSession`: a service for each tag with an `async throws` method for each operation (uses gen-swift-codable's `SwiftCodableType`)
- `gen-scala-circe` - Scala 3 case class or enum for each component, with circe codecs (`@skmtc/lang-scala`)
- `gen-scala-sttp` - Scala 3 SDK on sttp client 4: a service for each tag, with a method for each operation. It uses gen-scala-circe's router
- `gen-ruby-data` - Ruby `Data` class for each object and module for each enum, in the module `Models` (`@skmtc/lang-ruby`)
- `gen-ruby-faraday` - Ruby SDK on Faraday 2: a service for each tag, with a method for each operation (uses gen-ruby-data's router)
- `gen-sdk` - TypeScript SDK: a request function for each operation (inserts gen-zod and gen-typescript). A private package
- `gen-cli` - commander CLI: a command for each operation, in groups (inserts gen-sdk, gen-zod and gen-typescript). A private package

### Generator Pattern

Each generator follows a consistent pattern:

1. **Entry Point**: Each generator exports a default entry function (e.g., `typescriptEntry`, `zodEntry`) from `src/mod.ts`
2. **Main Projection**: A main class (e.g., `TsProjection`, `ZodProjection`) that handles the transformation
3. **Type Classes**: Individual classes for each output type (e.g., `TsString`, `TsObject`, `ZodString`, `ZodObject`)
4. **Base Class**: Most generators have a base class with common functionality for identifier and export path generation

### Core Dependencies

- `@skmtc/core` - Core framework providing `toModelEntry`, schema types, and transformation context
- Each router maps a schema to its snippet with a `switch` on `schema.type`; its `default` assigns to `never`, so a new schema type is a compile error
- Each generator has its own `deno.json` with name, version, and publish task

### Development Workflow

When modifying generators:
1. Each generator's test command includes necessary permissions (--allow-env, --allow-sys, --allow-read)
2. Generators use the package name from `deno.json` as their identifier
3. The main `deno.json` imports all generators locally and provides a unified publish task

Use US English spelling in code, prose and documentation