# @skmtc/gen-zod

![Coverage](https://coveralls.io/repos/github/skmtc/skmtc-generators/badge.svg?branch=main&flag=gen-zod)

OpenAPI to [Zod](https://zod.dev/) schema generator for [Skmtc](https://skm.tc).

The generated schemas need zod 4. Recursive models use zod 4 getters, which
zod 3 cannot type.

## Supported Features

- **Primitive types**: string, number, integer, boolean, void, unknown
- **Complex types**: object, array, union (oneOf/anyOf), references ($ref)
- **Modifiers**: nullable (`.nullable()`), optional (`.optional()`), and
  default (`.default()`) when `applyDefaults` is on (see
  [Defaults](#defaults))
- **Enums**: Single values (`z.literal()`) and multiple values (`z.enum()`)
- **String formats**: A format that Zod 4 has a check for gets that check, such
  as `z.email()` or `z.iso.datetime({ offset: true })`. `src/formats.ts` lists
  each format. Every other format, such as `uri-template`, is `z.string()`.
- **Patterns**: `.regex()`, with the `u` flag when the pattern compiles with
  it. A pattern that JavaScript cannot compile is not checked. A comment and a
  warning name it.
- **Integer validation**: Uses `z.number().int()` for integer types
- **Objects**: Nested objects, properties with special characters
- **Additional properties**: Record types (`z.record()`), mixed with regular
  properties using `.catchall()`
- **Arrays**: Typed arrays, nested arrays, arrays of objects
- **Unions**: Simple unions and discriminated unions (`z.discriminatedUnion()`).
  A union with a discriminator is `z.union()` when one of its members is
  nullable, has additional properties, is not an object, or has no literal
  value for the discriminator property. zod 4 does not accept those members.
  It is also `z.union()` when one of its members is in a cycle with the
  union, so the form does not depend on where a run enters the cycle.
- **References**: Schema references. A property that holds a reference inside
  a cycle is a getter. A model with no property on the way, such as a union
  that holds itself, is `z.lazy()`, typed with gen-typescript's type.
- **Name transformations**: kebab-case and snake_case to PascalCase

## Getting started

### Install Skmtc

```bash
deno install -g -A --unstable-worker-options jsr:@skmtc/cli -n skmtc -f
```

**Skmtc** runs on [Deno](https://deno.com). You can install it using

- `curl -fsSL https://deno.land/install.sh | sh` on MacOS/Linux
- `irm https://deno.land/install.ps1 | iex` on Windows

### Create project and generate artifacts using TUI

```bash
skmtc
```

![The Skmtc terminal UI creates a project and installs generators](https://raw.githubusercontent.com/skmtc/skmtc-generators/main/assets/demo.gif)

## Create project and generate artifacts using CLI

```bash
# Create project
skmtc init <project name>

# Install Zod generator, and the TypeScript generator it inserts types from
skmtc install @skmtc/gen-zod @skmtc/gen-typescript <project name>

# Bundle generator code
skmtc bundle <project name>

# Generate artifacts from OpenAPI schema
skmtc generate <project name> <path or url to openapi schema>
```

gen-zod inserts the type of a recursive model from `@skmtc/gen-typescript`.
Core needs that generator in the stack, and `skmtc generate` fails and names
it when it is not there. In the stack, gen-typescript writes a type for every
model. To write only the types that gen-zod inserts, name it in
`settings.skip` of `skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-typescript"] } }
```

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
import { z } from "zod";
import { flavor } from "@/types/flavor.generated.ts";
import { money } from "@/types/money.generated.ts";
import { decoration } from "@/types/decoration.generated.ts";
import { cakePropertiesNutrition } from "@/types/cakePropertiesNutrition.generated.ts";

export const cake = z.object({
  id: z.guid(),
  name: z.string().min(1).max(80),
  sku: z
    .string()
    .regex(/^CK-[0-9]{4}$/u)
    .optional(),
  flavor: flavor,
  price: money,
  layers: z.number().int().gte(1).lte(12),
  vegan: z.boolean().optional(),
  rating: z.number().gte(0).lte(5).optional(),
  tags: z.array(z.string()).optional(),
  decoration: decoration.optional(),
  nutrition: cakePropertiesNutrition.optional(),
  recipeNotes: z.string().optional(),
  shape: z.string().optional(),
  retiredAt: z.iso.datetime({ offset: true }).nullable().optional(),
  createdAt: z.iso.datetime({ offset: true }),
});
```

`src/types/order.generated.ts`:

```ts
import { z } from "zod";
import { customer } from "@/types/customer.generated.ts";
import { orderItem } from "@/types/orderItem.generated.ts";
import { orderStatus } from "@/types/orderStatus.generated.ts";
import { priority } from "@/types/priority.generated.ts";
import { money } from "@/types/money.generated.ts";
import { orderPropertiesDelivery } from "@/types/orderPropertiesDelivery.generated.ts";

export const order = z.object({
  id: z.guid(),
  customer: customer,
  items: z.array(orderItem),
  status: orderStatus,
  priority: priority.optional(),
  total: money,
  delivery: orderPropertiesDelivery,
  giftWrap: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
  placedAt: z.iso.datetime({ offset: true }),
});
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-zod/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-zod)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-zod
```

Edit the source in `.skmtc/<project>/gen-zod/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

### The schema of a string format

To choose the Zod schema of a string format, clone the generator and give
`formats` to the entry in `src/mod.ts`. For example, this makes a string with
the format `binary` a file:

```ts
export const zodEntry = toZodEntry({
  formats: { binary: 'z.file()' }
})
```

Each format that you set goes over its default in `src/formats.ts`.
`@skmtc/gen-typescript` has `scalars` for the type of the same format. Set
both, so that the schema and the type agree: `z.file()` needs
`scalars: { binary: 'File' }`. The type `Blob` does not agree with it:
`z.file()` refuses a `Blob` that is not a `File`.

The format alone does not say that a value is a file. With this setting,
a `binary` string in a JSON body or in a query parameter is a file too, and
that is text when the request runs.

## Usage Examples

<details>
<summary><h3>Basic Primitive Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "components": {
    "schemas": {
      "User": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "age": { "type": "number" },
          "score": { "type": "integer" },
          "isActive": { "type": "boolean" }
        },
        "required": ["id", "age", "score", "isActive"]
      }
    }
  }
}
```

</td>
<td valign="top">

```typescript
import { z } from "zod";

export const user = z.object({
  id: z.string(),
  age: z.number(),
  score: z.number().int(),
  isActive: z.boolean(),
});
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Optional Properties</h3></summary>

Properties not in the `required` array become optional:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Profile": {
    "type": "object",
    "properties": {
      "username": { "type": "string" },
      "bio": { "type": "string" },
      "website": { "type": "string" }
    },
    "required": ["username"]
  }
}
```

</td>
<td valign="top">

```typescript
export const profile = z.object({
  username: z.string(),
  bio: z.string().optional(),
  website: z.string().optional(),
});
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Enums and Literals</h3></summary>

Single enum values become literals, multiple values become z.enum:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Status": {
    "type": "string",
    "enum": ["active", "inactive", "pending"]
  },
  "Role": {
    "type": "string",
    "enum": ["admin"]
  }
}
```

</td>
<td valign="top">

```typescript
export const status = z.enum(["active", "inactive", "pending"]);
export const role = z.literal("admin");
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Arrays</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Tags": {
    "type": "array",
    "items": { "type": "string" }
  },
  "Matrix": {
    "type": "array",
    "items": {
      "type": "array",
      "items": { "type": "number" }
    }
  }
}
```

</td>
<td valign="top">

```typescript
export const tags = z.array(z.string());
export const matrix = z.array(z.array(z.number()));
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Nested Objects</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Company": {
    "type": "object",
    "properties": {
      "name": { "type": "string" },
      "address": {
        "type": "object",
        "properties": {
          "street": { "type": "string" },
          "city": { "type": "string" }
        },
        "required": ["street", "city"]
      }
    },
    "required": ["name", "address"]
  }
}
```

</td>
<td valign="top">

```typescript
// company.generated.ts
import {companyPropertiesAddress} from '@/types/companyPropertiesAddress.generated.ts'

export const company = z.object({
  name: z.string(),
  address: companyPropertiesAddress,
});

// companyPropertiesAddress.generated.ts
export const companyPropertiesAddress = z.object({
  street: z.string(),
  city: z.string(),
});
```

</td>
</tr>
</table>

The parser makes each nested object a component of the document. Its name
comes from its place: the property `address` of `Company` is
`Company_properties_address`. The generator writes it as a model with its
own name and file, and the parent imports it. The same occurs for a union,
an intersection, a map (an object with only `additionalProperties`) and an
enum of two values or more, in a property, an array, a union, a request
body, a response or a parameter.

</details>

<details>
<summary><h3>Nullable Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Article": {
    "type": "object",
    "properties": {
      "title": { "type": "string" },
      "publishedAt": {
        "type": "string",
        "nullable": true
      }
    },
    "required": ["title", "publishedAt"]
  }
}
```

</td>
<td valign="top">

```typescript
export const article = z.object({
  title: z.string(),
  publishedAt: z.string().nullable(),
});
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Union Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "StringOrNumber": {
    "anyOf": [
      { "type": "string" },
      { "type": "number" }
    ]
  },
  "Pet": {
    "oneOf": [
      {
        "type": "object",
        "properties": {
          "type": { "type": "string", "enum": ["cat"] },
          "meow": { "type": "boolean" }
        },
        "required": ["type", "meow"]
      },
      {
        "type": "object",
        "properties": {
          "type": { "type": "string", "enum": ["dog"] },
          "bark": { "type": "boolean" }
        },
        "required": ["type", "bark"]
      }
    ]
  }
}
```

</td>
<td valign="top">

```typescript
export const stringOrNumber = z.union([z.string(), z.number()]);

// Each object member of the union is a model of its own. With a
// `discriminator`, the union is z.discriminatedUnion('type', [...]).
export const pet = z.union([petOneOf0, petOneOf1]);

export const petOneOf0 = z.object({
  type: z.literal("cat"),
  meow: z.boolean(),
});

export const petOneOf1 = z.object({
  type: z.literal("dog"),
  bark: z.boolean(),
});
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Record Types (Additional Properties)</h3></summary>

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: the value of each other key is `z.unknown()`.

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Metadata": {
    "type": "object",
    "additionalProperties": { "type": "string" }
  },
  "Config": {
    "type": "object",
    "properties": {
      "id": { "type": "string" }
    },
    "required": ["id"],
    "additionalProperties": { "type": "number" }
  }
}
```

</td>
<td valign="top">

```typescript
export const metadata = z.record(z.string(), z.string());

export const config = z.object({ id: z.string() }).catchall(z.number());
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>References and Recursive Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Category": {
    "type": "object",
    "properties": {
      "name": { "type": "string" },
      "parent": { "$ref": "#/components/schemas/Category" }
    },
    "required": ["name"]
  }
}
```

</td>
<td valign="top">

```typescript
export const category = z.object({
  name: z.string(),
  get parent() {
    return category.optional();
  },
});
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Type Name Transformations</h3></summary>

Schema names are automatically converted to PascalCase:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Zod Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "user-profile": { "type": "string" },
  "api_response": { "type": "number" },
  "MyType": { "type": "boolean" }
}
```

</td>
<td valign="top">

```typescript
export const userProfile = z.string();
export const apiResponse = z.number();
export const myType = z.boolean();
```

</td>
</tr>
</table>

</details>

## Testing

Run tests for this generator:

```bash
cd gen-zod && deno task test
```

Or with coverage:

```bash
deno task test:coverage
```

Generate HTML coverage report:

```bash
deno task coverage:html
```

## Support

- [Discord Community](https://discord.gg/skmtc)
- [GitHub Issues](https://github.com/skimah/skmtc-generators/issues)
- [Documentation](https://docs.skm.tc)

## License

[MIT](LICENSE).

## Naming a model

A model is named from its `refName` (the last segment of its `$ref`). Two
models can have names that come out the same, such as `pet` and `Pet`, or
refs to `…/A/properties/disk` and `…/B/properties/disk`. The second one
then gets a counter in its name, such as `Pet2`, and the manifest has a
`DUPLICATE_NAME` warning for it. For components, the order of
`components.schemas` decides which one is the second. A model that the
parser makes from a nested schema can get a counter too: the `disk` objects
of `pet` and `Pet` are `petPropertiesDisk` and `petPropertiesDisk2`. To
choose the name, set `name` on one of them in `skmtc.config.json`:

```jsonc
{
  "settings": {
    "enrichments": {
      "@skmtc/gen-zod": {
        // A component is keyed by its name, any other target by its whole pointer.
        "Pet": { "main": { "name": "upperPet" } },
        "#/components/schemas/B/properties/disk": { "main": { "name": "webServiceDisk" } }
      }
    }
  }
}
```

Write a pointer with no percent escapes: `#/paths/~1x~1{id}/…`, also when the
`$ref` in the document has `%7Bid%7D`.

Write the settings of a model below `main` only. A model has one schema, and
each reference to the model names that schema. The run reports another
variant as `notSupported` in `manifest.results`, and writes nothing for it.

To make the run fail at the second model, set
`settings.generate.deduplicate` to `none` in `skmtc.config.json`. The run
then fails with `Registered definition mismatch`.

A model that refers back to itself also inserts gen-typescript's type,
which is named by gen-typescript. If the type's name clashes, set its `name`
under `@skmtc/gen-typescript`.

## Defaults

A schema's `default` is left out unless you set `applyDefaults` in the
generator scope:

```jsonc
{
  "settings": {
    "enrichments": {
      "@skmtc/gen-zod": {
        "_generator": { "applyDefaults": true }
      }
    }
  }
}
```

With `applyDefaults: true`, each schema with a `default` gets
`.default(value)`. On an optional key it takes the place of `.optional()`:
`archived: z.boolean().default(false)`.
Without it, or with `false`, the output is the same as before the setting.

- An object or array default is `.prefault(value)`. Zod parses the value
  through the schema, so `default: {}` fills in the defaults of the keys
  inside it.
- The parser makes a nested object, and an enum of two values or more, a
  model of its own. Its default goes with it to that model:
  `configPropertiesOpts = z.object({…}).prefault({})`. The key that refers
  to the model is `.optional()`: `opts: configPropertiesOpts.optional()`.
  Zod 4 applies the default inside `.optional()`, so `config.parse({})`
  fills in `opts`.
- A key that refers back into its own cycle renders as a getter. Its default
  is left out, and it stays `.optional()`. The same is true for a value that
  holds such a key anywhere inside it, such as an object with a `parent` key
  that refers back. With a default there, TypeScript cannot type the getter.
  The defaults of keys inside the value that are not in the cycle still
  render.

`.default()` changes the type that Zod infers. The key is optional on the
input and always present on the output. gen-typescript's type does not
change. When each key with a default is optional, the type is equal to
`z.input` of the schema. A required key with a default is optional on
`z.input` and required in the type. For a field with a default, `z.infer`
(equal to `z.output`) is narrower than the generated type. A parsed value is
assignable to the generated type, and `parse` accepts a value of the
generated type.

## Values that arrive as text

A query, path, header or cookie parameter and a field of a URL-encoded form
arrive as text. A generator that validates them calls gen-zod's router,
`toZodValue`, with `coerce: true`:

```ts
import { toZodValue } from '@skmtc/gen-zod'

const value = toZodValue({ schema, required: true, destinationPath, context, coerce: true })
```

| Schema | Without `coerce` | With `coerce` |
|---|---|---|
| `number` | `z.number()` | `z.coerce.number()` |
| `integer` | `z.number().int()` | `z.coerce.number().int()` |
| `boolean` | `z.boolean()` | `z.stringbool()` |
| `array` | `z.array(…)` | `z.preprocess((value) => Array.isArray(value) ? value : [value], z.array(…))` |

- A coerced number is in a `z.preprocess` that makes blank text absent.
  `Number('')` is 0, so without it an empty parameter is read as 0. Blank
  text is refused, and so is text that is not a number.
- `coerce` passes down to the properties of an object, the items of an array
  and the members of a union.
- A `$ref` is a reference to the twin of its model that reads text. The
  twin has the name of the model with `FromString` at its end, in a file of
  its own: `pageSizeFromString` in `pageSizeFromString.generated.ts`. It
  coerces what the model holds, and a `$ref` in it is a reference to a twin
  too. The parser makes each inline union, object and enum of two values or
  more a model. Thus a parameter with such a schema is a `$ref`.
- A model that is a string has no twin. A string reads the same from text
  as from JSON.
- A component whose own name ends with `FromString` can have the name and
  the file of the twin of another component. The run then fails for that
  definition. Rename the component, or give it a `name` enrichment.
- An enum of numbers or booleans stays a set of literals, and does not coerce.
- A model that `zodEntry` writes is never coerced. `coerce` is for the
  generator that calls the router. [`@skmtc/gen-hono`](https://jsr.io/@skmtc/gen-hono)
  is an example. To get the twin of one model, insert the model with the
  option `coerce`:

  ```ts
  context.insert({ projection: ZodProjection, ref, destinationPath, options: { coerce: true } })
  ```
