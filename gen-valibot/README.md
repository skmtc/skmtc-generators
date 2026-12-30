# @skmtc/gen-valibot

![Coverage](https://coveralls.io/repos/github/skmtc/skmtc-generators/badge.svg?branch=main&flag=gen-valibot)

OpenAPI to [Valibot](https://valibot.dev/) schema generator for [Skmtc](https://skm.tc).

## Supported Features

- **Primitive types**: string, number, integer, boolean
- **Complex types**: object, array, union (oneOf/anyOf)
- **Modifiers**: nullable, optional
- **Enums**: Single values (literal) and multiple values (picklist)
- **String formats**: A format that valibot has an action for gets that
  action, such as `v.email()` or `v.isoTimestamp()`. `src/formats.ts` lists
  each format. Every other format, such as `duration` or `uri-template`, is
  `v.string()`. Since 0.3.0, `date-time` is `v.isoTimestamp()`: the
  `v.isoDateTime()` of earlier releases refused an RFC 3339 date-time.
- **Lengths**: `v.minLength()` and `v.maxLength()`.
- **Patterns**: `v.regex()`, with the `u` flag when the pattern compiles with
  it. A pattern that JavaScript cannot compile is not checked. A comment and a
  warning name it.
- **Enums** drop the format, length and pattern checks: an enum lists every
  value it accepts.
- **Integer validation**: Uses `v.pipe(v.number(), v.integer())`
- **References**: Schema references via `$ref`
- **Additional properties**: Record types (`v.record()`), mixed with regular
  properties using `v.objectWithRest()`
- **Nested structures**: Deeply nested objects and arrays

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

# Install Valibot generator, and the TypeScript generator it inserts types from
skmtc install @skmtc/gen-valibot @skmtc/gen-typescript <project name>

# Bundle generator code
skmtc bundle <project name>

# Generate artifacts from OpenAPI schema
skmtc generate <project name> <path or url to openapi schema>
```

gen-valibot inserts the type of a recursive model from
`@skmtc/gen-typescript`. Core needs that generator in the stack, and
`skmtc generate` fails and names it when it is not there. In the stack,
gen-typescript writes a type for every model. To write only the types that
gen-valibot inserts, name it in `settings.skip` of `skmtc.config.json`:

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
import * as v from "valibot";
import { flavor } from "@/types/flavor.generated.ts";
import { money } from "@/types/money.generated.ts";
import { decoration } from "@/types/decoration.generated.ts";
import { cakePropertiesNutrition } from "@/types/cakePropertiesNutrition.generated.ts";

export const cake = v.object({
  id: v.pipe(v.string(), v.uuid()),
  name: v.pipe(v.string(), v.minLength(1), v.maxLength(80)),
  sku: v.optional(v.pipe(v.string(), v.regex(/^CK-[0-9]{4}$/u))),
  flavor: flavor,
  price: money,
  layers: v.pipe(v.number(), v.integer()),
  vegan: v.optional(v.boolean()),
  rating: v.optional(v.number()),
  tags: v.optional(v.array(v.string())),
  decoration: v.optional(decoration),
  nutrition: v.optional(cakePropertiesNutrition),
  recipeNotes: v.optional(v.string()),
  shape: v.optional(v.string()),
  retiredAt: v.optional(v.nullable(v.pipe(v.string(), v.isoTimestamp()))),
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
});
```

`src/types/order.generated.ts`:

```ts
import * as v from "valibot";
import { customer } from "@/types/customer.generated.ts";
import { orderItem } from "@/types/orderItem.generated.ts";
import { orderStatus } from "@/types/orderStatus.generated.ts";
import { priority } from "@/types/priority.generated.ts";
import { money } from "@/types/money.generated.ts";
import { orderPropertiesDelivery } from "@/types/orderPropertiesDelivery.generated.ts";

export const order = v.object({
  id: v.pipe(v.string(), v.uuid()),
  customer: customer,
  items: v.array(orderItem),
  status: orderStatus,
  priority: v.optional(priority),
  total: money,
  delivery: orderPropertiesDelivery,
  giftWrap: v.optional(v.boolean()),
  notes: v.optional(v.nullable(v.pipe(v.string(), v.maxLength(500)))),
  placedAt: v.pipe(v.string(), v.isoTimestamp()),
});
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-valibot/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-valibot)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-valibot
```

Edit the source in `.skmtc/<project>/gen-valibot/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## Usage Examples

<details>
<summary><h3>Basic Types</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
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
          "isActive": { "type": "boolean" }
        },
        "required": ["id", "age"]
      }
    }
  }
}
```

</td>
<td valign="top">

```typescript
import * as v from "valibot"

export const user = v.object({
  id: v.string(),
  age: v.number(),
  isActive: v.optional(v.boolean())
})
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Enums and Literals</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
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
export const status = v.picklist(["active", "inactive", "pending"])
export const role = v.literal("admin")
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Arrays and Nested Objects</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Team": {
    "type": "object",
    "properties": {
      "name": { "type": "string" },
      "members": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": { "type": "string" },
            "role": { "type": "string" }
          },
          "required": ["id", "role"]
        }
      }
    },
    "required": ["name", "members"]
  }
}
```

</td>
<td valign="top">

```typescript
// team.generated.ts
import {teamPropertiesMembersItems} from '@/types/teamPropertiesMembersItems.generated.ts'

export const team = v.object({
  name: v.string(),
  members: v.array(teamPropertiesMembersItems)
})

// teamPropertiesMembersItems.generated.ts
export const teamPropertiesMembersItems = v.object({
  id: v.string(),
  role: v.string()
})
```

</td>
</tr>
</table>

The parser makes each nested object a component of the document. Its name
comes from its place: the `items` of the property `members` of `Team` is
`Team_properties_members_items`. The generator writes it as a model with
its own name and file, and the parent imports it. The same occurs for a
union, an intersection, a map (an object with only `additionalProperties`)
and an enum of two values or more, in a property, an array, a union, a
request body, a response or a parameter.

</details>

<details>
<summary><h3>Nullable and Optional Fields</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Profile": {
    "type": "object",
    "properties": {
      "bio": {
        "type": "string",
        "nullable": true
      },
      "website": { "type": "string" }
    },
    "required": ["bio"]
  }
}
```

</td>
<td valign="top">

```typescript
export const profile = v.object({
  bio: v.nullable(v.string()),
  website: v.optional(v.string())
})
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
<th>Valibot Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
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
// Each object member of the union is a model of its own.
export const pet = v.union([petOneOf0, petOneOf1])

export const petOneOf0 = v.object({
  type: v.literal("cat"),
  meow: v.boolean()
})

export const petOneOf1 = v.object({
  type: v.literal("dog"),
  bark: v.boolean()
})
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>String Formats</h3></summary>

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Event": {
    "type": "object",
    "properties": {
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    },
    "required": ["createdAt"]
  }
}
```

</td>
<td valign="top">

```typescript
export const event = v.object({
  createdAt: v.pipe(v.string(), v.isoTimestamp())
})
```

</td>
</tr>
</table>

</details>

<details>
<summary><h3>Additional Properties</h3></summary>

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: the value of each other key is `v.unknown()`.

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
  "Metadata": {
    "type": "object",
    "additionalProperties": { "type": "string" }
  }
}
```

</td>
<td valign="top">

```typescript
export const metadata = v.record(v.string(), v.string())
```

</td>
</tr>
</table>

With both properties and additionalProperties:

<table>
<tr>
<th>Input (OpenAPI Schema)</th>
<th>Valibot Schema</th>
</tr>
<tr>
<td valign="top">

```json
{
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
export const config = v.objectWithRest({ id: v.string() }, v.number())
```

</td>
</tr>
</table>

</details>

## Testing

Run tests for this generator:

```bash
cd gen-valibot && deno task test
```

Or with coverage:

```bash
deno task test:coverage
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
`components.schemas` decides which one is the second. To choose the name,
set `name` on one of them in `skmtc.config.json`:

```jsonc
{
  "settings": {
    "enrichments": {
      "@skmtc/gen-valibot": {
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
