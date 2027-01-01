<div align="center">
  <a href="https://skmtc.dev">
    <img alt="Skmtc logo" src="https://raw.githubusercontent.com/skmtc/skmtc/main/assets/skmtc-mark.svg" height="96">
  </a>
  <h1>@skmtc/gen-typescript</h1>

<a href="https://jsr.io/@skmtc/gen-typescript"><img alt="Version on JSR" src="https://img.shields.io/jsr/v/@skmtc/gen-typescript?style=for-the-badge&labelColor=000000"></a>
<a href="https://github.com/skmtc/skmtc-generators/blob/main/gen-typescript/LICENSE"><img alt="License" src="https://img.shields.io/github/license/skmtc/skmtc-generators?style=for-the-badge&labelColor=000000"></a>
<a href="https://coveralls.io/github/skmtc/skmtc-generators?branch=main"><img alt="Test coverage of the skmtc-generators repository" src="https://img.shields.io/coverallsCoverage/github/skmtc/skmtc-generators?branch=main&style=for-the-badge&labelColor=000000"></a>
<a href="https://discord.com/invite/Mg88C8Xu5Y"><img alt="Join the community on Discord" src="https://img.shields.io/badge/Discord-Join%20chat-5865F2?style=for-the-badge&logo=discord&logoColor=white&labelColor=000000"></a>

</div>

`@skmtc/gen-typescript` is a [Skmtc](https://skmtc.dev) generator. It writes a
TypeScript type for each schema of an OpenAPI document.

- **Types only.** One type for each schema, in a file of its own by default.
  The files import no library.
- **Built to combine.** Query hooks, forms and validators from other Skmtc
  generators use these types by name. Skmtc writes each type once and adds
  the imports. See
  [Use it with other generators](#use-it-with-other-generators).
- **Yours to change.** Names, file structure and the code itself are
  TypeScript in the generator. `skmtc clone` copies it into your project.
  Change a name there, and each generator that uses the types follows. See
  [Change what it writes](#change-what-it-writes).

## When to use it

Use it when you want more than types from one OpenAPI document: query hooks,
forms, validators or server routes that all use the same types. Each of
those generators brings this one, so you often get it without an install.

Use it alone when you want to own the output: the names, the file structure
and the code are yours to change.

If you want only types and the default output of a tool is fine, a types-only
tool such as [`openapi-typescript`](https://openapi-ts.dev) is less to set
up.

## Getting started

Install the Skmtc CLI on macOS or Linux. For Windows, see the
[Skmtc README](https://github.com/skmtc/skmtc#set-up-yourself).

```bash
curl -fsSL https://skmtc.dev/install | sh
```

Then create a project, add the generator and generate:

```bash
# Create a project: its name, and the folder that the "@/" import alias points to
skmtc init my-api src

# Add this generator
skmtc install @skmtc/gen-typescript my-api

# Generate from an OpenAPI document: a URL or a local path.
# --save stores it, so the next run is `skmtc generate my-api`.
skmtc generate my-api ./openapi.json --save
```

The types are in `src/types/`, one file for each model:
`src/types/user.generated.ts` for the schema `User`.

`skmtc` with no arguments opens a terminal UI that does the same steps:

<div align="center">
  <img alt="The Skmtc terminal UI creates a project and installs generators" src="https://raw.githubusercontent.com/skmtc/skmtc-generators/main/assets/demo.gif" width="720">
</div>

### Requirements

- **Runtime.** The installer also installs [Deno](https://deno.com), the
  runtime of the CLI, when Deno is not there yet. The generated code needs no
  runtime and no library.
- **OpenAPI.** 3.0, 3.1 and 3.2. Skmtc converts a Swagger 2 document first.
- **The `@/` alias.** Generated files import each other through `@/`. The
  folder you give to `init` must be the one that the alias points to, such as
  `"paths": { "@/*": ["./src/*"] }` in `tsconfig.json`.
- **TypeScript.** The output compiles with `strict`, and with
  `exactOptionalPropertyTypes` on or off. Each import is an `import type`, so
  the `.ts` at the end of its path needs no compiler option. Checked with
  TypeScript 5.9 and `moduleResolution: bundler`.
- **Formatting.** The generator does not format its output. Put
  `"format": [{ "formatter": "oxfmt" }]` in the `settings` of
  `skmtc.config.json`, or run your formatter on the folder. The Cake Shop
  files below are shown after `oxfmt` and its default options. The other
  examples on this page are shown after Prettier, with single quotes and no
  semicolons.
- **Versions.** The package is at 0.x: a minor release can change the output.
  `skmtc install` pins an exact version, so the output changes only when you
  update.

## Example

This schema:

```json
{
  "User": {
    "type": "object",
    "properties": {
      "id": { "type": "string", "format": "uuid" },
      "name": { "type": "string" },
      "age": { "type": "integer" },
      "email": { "type": "string", "nullable": true },
      "role": { "type": "string", "enum": ["admin", "member"] },
      "tags": { "type": "array", "items": { "type": "string" } },
      "manager": { "$ref": "#/components/schemas/User" }
    },
    "required": ["id", "name", "email", "role"]
  }
}
```

gives two files.

`src/types/user.generated.ts`:

```ts
import type { UserPropertiesRole } from '@/types/userPropertiesRole.generated.ts'

export type User = {
  id: string
  name: string
  age?: number | undefined
  email: string | null
  role: UserPropertiesRole
  tags?: Array<string> | undefined
  manager?: User | undefined
}
```

`src/types/userPropertiesRole.generated.ts`:

```ts
export type UserPropertiesRole = 'admin' | 'member'
```

The enum of `role` is a model of its own, with a name from its place in the
document. [Nested schemas](#nested-schemas) lists the schemas that get one.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output, formatted with `oxfmt` and its default
options. For the same text in your project, put
`"format": [{ "formatter": "oxfmt" }]` in the `settings` of
`skmtc.config.json`. Without it, Skmtc does not format the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/types/cake.generated.ts`:

```ts
import type { Flavor } from "@/types/flavor.generated.ts";
import type { Money } from "@/types/money.generated.ts";
import type { Decoration } from "@/types/decoration.generated.ts";
import type { CakePropertiesNutrition } from "@/types/cakePropertiesNutrition.generated.ts";

export type Cake = {
  id: string;
  name: string;
  sku?: string | undefined;
  flavor: Flavor;
  price: Money;
  layers: number;
  vegan?: boolean | undefined;
  rating?: number | undefined;
  tags?: Array<string> | undefined;
  decoration?: Decoration | undefined;
  nutrition?: CakePropertiesNutrition | undefined;
  recipeNotes?: string | undefined;
  shape?: string | undefined;
  retiredAt?: (string | null) | undefined;
  createdAt: string;
};
```

`src/types/order.generated.ts`:

```ts
import type { Customer } from "@/types/customer.generated.ts";
import type { OrderItem } from "@/types/orderItem.generated.ts";
import type { OrderStatus } from "@/types/orderStatus.generated.ts";
import type { Priority } from "@/types/priority.generated.ts";
import type { Money } from "@/types/money.generated.ts";
import type { OrderPropertiesDelivery } from "@/types/orderPropertiesDelivery.generated.ts";

export type Order = {
  id: string;
  customer: Customer;
  items: Array<OrderItem>;
  status: OrderStatus;
  priority?: Priority | undefined;
  total: Money;
  delivery: OrderPropertiesDelivery;
  giftWrap?: boolean | undefined;
  notes?: (string | null) | undefined;
  placedAt: string;
};
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-typescript/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-typescript)
shows what this generator writes for each OpenAPI edge case.

## What it writes

| Schema | TypeScript |
| --- | --- |
| `string` | `string` |
| `number`, `integer` | `number` |
| `integer` with `format: int64` | `number` |
| `boolean` | `boolean` |
| `const`, or `enum` with one value | `'admin'` |
| `enum` with two values or more | `'active' \| 'inactive' \| 'pending'` |
| `array` | `Array<string>` |
| `object` with properties | `{ id: string; name: string }` |
| A property that is not in `required` | `bio?: string \| undefined` |
| `nullable: true`, or `type: ['string', 'null']` in OpenAPI 3.1 | `string \| null` |
| `object` with only `additionalProperties` | `{ [key: string]: string }` |
| `additionalProperties: true` or `additionalProperties: {}`, which mean the same | `{ [key: string]: unknown }` |
| `object` with properties and `additionalProperties` | `{ id: string; [key: string]: number \| string }` |
| `object` with no properties | `Record<string, never>` |
| `oneOf`, `anyOf` | `string \| number` |
| `allOf` | One object with the properties of each member, or `(A) & (B)` when the parser keeps the members apart |
| `$ref` | The name of the model, such as `Category`, with its import. A model can refer to itself. |
| A schema with no type | `unknown` |

An optional property is `bio?: string | undefined`. It thus accepts a missing
key and an explicit `undefined`, also when `exactOptionalPropertyTypes` is on.

### What it does not write

- **No comments.** A `description` gives no JSDoc comment.
- **No annotations.** `readOnly`, `writeOnly`, `deprecated` and `default` do
  not change the type.
- **No discriminator logic.** A `oneOf` with a `discriminator` is the union of
  its members, such as `Cat | Dog`.
- **No tuples.** An array with `prefixItems` is `Array<unknown>`, and the run
  has a parse warning for it.

If you need one of these, [clone the generator](#change-what-it-writes) or
[open an issue](https://github.com/skmtc/skmtc-generators/issues).

### Names and files

The name of a type comes from the name of its schema, in PascalCase:
`user-profile` and `api_response` give `UserProfile` and `ApiResponse`. The
file is `@/types/<name>.generated.ts`, with a lower-case first letter:
`@/types/userProfile.generated.ts`. Both rules are yours to change: see
[Change the names](#change-the-names) and
[Change the file structure](#change-the-file-structure).

### Nested schemas

The parser makes each nested object a component of the document. Its name
comes from its place: the property `address` of `Company` is
`Company_properties_address`. The generator writes it as a model with its
own name and file, `CompanyPropertiesAddress`, and the parent imports it. The
same goes for a union, an intersection, a map (an object with only
`additionalProperties`) and an enum of two values or more, in a property, an
array, a union, a request body, a response or a parameter. Thus each of them
has a name that other code, and other generators, can use.

Each object member of a `oneOf` is a model too:

```ts
// animal.generated.ts
import type { AnimalOneOf0 } from '@/types/animalOneOf0.generated.ts'
import type { AnimalOneOf1 } from '@/types/animalOneOf1.generated.ts'

export type Animal = AnimalOneOf0 | AnimalOneOf1

// animalOneOf0.generated.ts
export type AnimalOneOf0 = { type: 'cat'; meow: boolean }

// animalOneOf1.generated.ts
export type AnimalOneOf1 = { type: 'dog'; bark: boolean }
```

A name from a place changes when the place changes: put `dog` first, and it
becomes `AnimalOneOf0`. The number is the place in the document, and a `null`
member counts. The name has `Merged` before the number (`AnimalOneOfMerged0`)
in two cases:

- A keyword next to the `oneOf` changes the member, such as `required`. This
  also replaces a member that is a `$ref`.
- The member is an inline `allOf` that the parser merges.

For a name that stays, make the schema a component and refer to it with `$ref`,
with no keyword next to the `oneOf` that changes it. `Animal` is then
`Cat | Dog`. You can also give one schema a name: see
[Naming a model](#naming-a-model).

### String formats

A string with one of these formats is `string`: `date-time`, `date`, `time`,
`email`, `uri`, `url`, `uuid`, `hostname`, `ipv4`, `ipv6`, `byte`,
`password` and `id`. A string with the format `binary` is the content of a
file, so it is `Blob`. A string with any other format, such as `duration`, is
`unknown`, so that you see it and choose its type.

To choose the type of a format,
[clone the generator](#change-what-it-writes) and give `scalars` to the entry
in `src/mod.ts`. For example, this makes a date a `Date` and a duration a
`string`:

```ts
export const typescriptEntry = toTypescriptEntry({
  scalars: { 'date-time': 'Date', duration: 'string' }
})
```

An `enum` on the string comes before its format.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-typescript
```

Edit the source in `.skmtc/<project>/gen-typescript/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

### Change the names

One function makes each name:
[`toIdentifierName` in `src/base.ts`](https://github.com/skmtc/skmtc-generators/blob/main/gen-typescript/src/base.ts#L10).
For example, this gives `UserDto` for `User`:

```ts
toIdentifierName({ ref, enrichments }): string {
  return enrichments.subject?.name ?? sanitize(`${capitalize(camelCase(ref.refName))}Dto`, { type: 'type' }).name
},
```

The file and the imports follow the name: `@/types/userDto.generated.ts`. To
change the name of one model and keep the rule, see
[Naming a model](#naming-a-model).

### Change the file structure

`toExportPath`, in the same file, gives each model its file. It can return
any path: a folder for each group of models, another file name, or one file
for every model. For example, this puts every type in
`src/models.generated.ts`:

```ts
toExportPath(): string {
  return '@/models.generated.ts'
}
```

Types in the same file need no import, and the generator writes none.

### Naming a model

This section is about the name of one model, with no clone. To change how
every name is made, see [Change the names](#change-the-names).

A model is named from its `refName` (the last segment of its `$ref`). Two
models can have names that come out the same, such as `pet` and `Pet`, or
refs to `…/A/properties/disk` and `…/B/properties/disk`. The second one
then gets a counter in its name, such as `Pet2`, and the manifest has a
`DUPLICATE_NAME` warning for it. For components, the order of
`components.schemas` decides which one is the second. A model that the
parser makes from a nested schema can get a counter too: the `disk` objects
of `pet` and `Pet` are `PetPropertiesDisk` and `PetPropertiesDisk2`. To
choose the name, set `name` on one of them in `skmtc.config.json`:

```jsonc
{
  "settings": {
    "enrichments": {
      "@skmtc/gen-typescript": {
        // A component is keyed by its name, any other target by its whole pointer.
        "Pet": { "main": { "name": "upperPet" } },
        "#/components/schemas/B/properties/disk": { "main": { "name": "webServiceDisk" } }
      }
    }
  }
}
```

A `name` must be a valid name for a TypeScript type. A reserved word such as
`class`, or a built-in type name such as `string`, fails the run.

Write a pointer with no percent escapes: `#/paths/~1x~1{id}/…`, also when the
`$ref` in the document has `%7Bid%7D`.

Write the settings of a model below `main` only. A model has one type, and
each reference to the model names that type. The run reports another
variant as `notSupported` in `manifest.results`, and writes nothing for it.

To make the run fail at the second model, set
`settings.generate.deduplicate` to `none` in `skmtc.config.json`. The run
then fails with `Registered definition mismatch`.

## Use it with other generators

Skmtc generators build on each other. A generator asks another generator for
the code it needs, and uses it by name. Skmtc writes that code once and adds
the import. You set no order and no links between the generators.

Install a Zod generator and a query generator:

```bash
skmtc install @skmtc/gen-zod @skmtc/gen-tanstack-query-fetch-zod my-api
```

For the Petstore document, the hook for `POST /pet` then starts with these
lines:

```ts
import { type Pet, pet } from '@/types/pet.generated.ts'
import { useMutation, useQueryClient, UseMutationOptions } from '@tanstack/react-query'

export type UseCreateApiPetArgs = { body: Pet }
```

The query generator wrote neither `Pet` nor `pet`. It asked this generator
for the type and `@skmtc/gen-zod` for the schema. You did not install this
generator: the query generator brought it, and it writes only the types that
another generator asks for.

Forms go one level further. `@skmtc/gen-shadcn-form` asks for a hook, the
hook asks for a schema and a type, and all of them use the same types.

### Change one generator, and the others follow

Clone this generator and add `Dto` to its names, as
[Change the names](#change-the-names) shows. Generate again. The same hook,
from the same published query generator, starts with these lines:

```ts
import type { PetDto } from '@/types/petDto.generated.ts'
import { pet } from '@/types/pet.generated.ts'
import { useMutation, useQueryClient, UseMutationOptions } from '@tanstack/react-query'

export type UseCreateApiPetArgs = { body: PetDto }
```

You changed one function. The new name, the new file and the import are in
each hook that uses the type.

For how this works, see
[Definitions and files](https://github.com/skmtc/skmtc/blob/main/deno/docs/concepts/definitions-and-files.md)
in the Skmtc documentation. To use these types in a generator of your own,
see
[How to compose with another generator](https://github.com/skmtc/skmtc/blob/main/deno/docs/authoring/how-to/compose-with-another-generator.md).

## Documentation

- [Skmtc documentation](https://github.com/skmtc/skmtc/blob/main/deno/docs/README.md): install, configure and run generators.
- [Languages and generators](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/languages.md): each released generator and its library.
- [Source of this generator](https://github.com/skmtc/skmtc-generators/tree/main/gen-typescript)

## Community

- [Discord](https://discord.com/invite/Mg88C8Xu5Y): get help and share what you build.
- [GitHub Issues](https://github.com/skmtc/skmtc-generators/issues): report a bug or ask for a feature.

## Contributing

The source is in
[skmtc/skmtc-generators](https://github.com/skmtc/skmtc-generators). To run
the tests of this generator:

```bash
cd gen-typescript
deno task test             # the tests
deno task test:typecheck   # compiles the generated output
```

## License

[MIT](https://github.com/skmtc/skmtc-generators/blob/main/gen-typescript/LICENSE)
