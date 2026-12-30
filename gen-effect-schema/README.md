# @skmtc/gen-effect-schema

OpenAPI to [Effect](https://effect.website) 4 `Schema` generator for
[Skmtc](https://skm.tc).

Writes one schema per component to `@/schema-effect/<name>.generated.ts`, plus a
barrel at `@/schema-effect/index.generated.ts`. Each schema carries the
PascalCase name of the type it decodes to
(`export const User = Schema.Struct(…)`).

The parser makes each nested object, union, intersection and map, and each
enum of two values or more, a component. Its name comes from its place: the
property `address` of `Company` is `Company_properties_address`. It gets a
schema and a file of its own, `CompanyPropertiesAddress` in
`@/schema-effect/companyPropertiesAddress.generated.ts`, and `Company`
imports it.

## What it renders

- **Primitives**: string, number (`Schema.Finite`), integer (`Schema.Int`),
  boolean
- **Checks**: string length and pattern; numeric bounds
- **String formats**: `uuid` gets `Schema.isGUID()`, since 0.2.0. Effect 4
  has no check that keeps the value a string for the other formats, so they
  stay `Schema.String`. `src/formats.ts` lists each format.
- **Composites**: object (`Schema.Struct`), array, `additionalProperties`
  (`Schema.Record`), union. `additionalProperties: true` and
  `additionalProperties: {}` mean the same, and both give
  `Schema.Record(Schema.String, Schema.Unknown)`, alone or beside named keys
- **Enums**: `Schema.Literals`
- **Modifiers**: optional, nullable
- **References**: `$ref` lands as an import of the target schema, never an
  inline copy
- **Recursion**: a recursive reference is wrapped in `Schema.suspend`, typed
  with the model's type from `@skmtc/gen-typescript` (written to `@/types/`)

## An `allOf` that keeps a `$ref`

The parser merges the members of an `allOf` into one schema, which renders
as one `Schema.Struct`. By default the parser keeps a `$ref` that closes a
cycle, and the schema is then an intersection of the `$ref` and the other
members. Effect has no intersection of schemas, so the run fails, and the
error names the schema. To have the parser merge each `allOf`, set
`settings.parse.intersections` to `"merge"` in `skmtc.config.json`.

## Coerced readings

A peer generator can ask for a model's query-string reading with
`context.insert({ projection: EffectProjection, ref, options: { coerce: true } })`.
That writes `<Name>FromString` beside the JSON reading: number and boolean
leaves decode from strings, and arrays accept a lone value. A component name
ending in `FromString` is refused, because it would collide with a twin.

## Options

At `skmtc.config.json#settings.enrichments["@skmtc/gen-effect-schema"]._generator`:

- `defaults` (boolean, default `false`): render a schema's `default` as a
  decoding default (`Schema.withDecodingDefaultType`).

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

`src/schema-effect/cake.generated.ts`:

```ts
import { Schema } from "effect";
import { Flavor } from "@/schema-effect/flavor.generated.ts";
import { Money } from "@/schema-effect/money.generated.ts";
import { Decoration } from "@/schema-effect/decoration.generated.ts";
import { CakePropertiesNutrition } from "@/schema-effect/cakePropertiesNutrition.generated.ts";

export const Cake = Schema.Struct({
  id: Schema.String.check(Schema.isGUID()),
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(80)),
  sku: Schema.optional(Schema.String.check(Schema.isPattern(/^CK-[0-9]{4}$/u))),
  flavor: Flavor,
  price: Money,
  layers: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(12)),
  vegan: Schema.optional(Schema.Boolean),
  rating: Schema.optional(
    Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(5)),
  ),
  tags: Schema.optional(Schema.mutable(Schema.Array(Schema.String)).check(Schema.isMaxLength(10))),
  decoration: Schema.optional(Decoration),
  nutrition: Schema.optional(CakePropertiesNutrition),
  recipeNotes: Schema.optional(Schema.String),
  shape: Schema.optional(Schema.String),
  retiredAt: Schema.optional(Schema.NullOr(Schema.String)),
  createdAt: Schema.String,
});
```

`src/schema-effect/order.generated.ts`:

```ts
import { Schema } from "effect";
import { Customer } from "@/schema-effect/customer.generated.ts";
import { OrderItem } from "@/schema-effect/orderItem.generated.ts";
import { OrderStatus } from "@/schema-effect/orderStatus.generated.ts";
import { Priority } from "@/schema-effect/priority.generated.ts";
import { Money } from "@/schema-effect/money.generated.ts";
import { OrderPropertiesDelivery } from "@/schema-effect/orderPropertiesDelivery.generated.ts";

export const Order = Schema.Struct({
  id: Schema.String.check(Schema.isGUID()),
  customer: Customer,
  items: Schema.mutable(Schema.Array(OrderItem)).check(Schema.isMinLength(1)),
  status: OrderStatus,
  priority: Schema.optional(Priority),
  total: Money,
  delivery: OrderPropertiesDelivery,
  giftWrap: Schema.optional(Schema.Boolean),
  notes: Schema.optional(Schema.NullOr(Schema.String.check(Schema.isMaxLength(500)))),
  placedAt: Schema.String,
});
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-effect-schema/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-effect-schema)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-effect-schema
```

Edit the source in `.skmtc/<project>/gen-effect-schema/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

Output paths are fixed in `src/base.ts`. To write to other paths, edit
`toExportPath` in the clone.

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
      "@skmtc/gen-effect-schema": {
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

To make the run fail at the second model, set
`settings.generate.deduplicate` to `none` in `skmtc.config.json`. The run
then fails with `Registered definition mismatch`.

A model that refers back to itself also inserts gen-typescript's type,
which is named by gen-typescript. If the type's name clashes, set its `name`
under `@skmtc/gen-typescript`.

## Stack

gen-effect-schema inserts the type of a recursive model from
`@skmtc/gen-typescript`. Core needs that generator in the stack, and
`skmtc generate` fails and names it when it is not there. In the stack,
gen-typescript writes a type for every model. To write only the types that
gen-effect-schema inserts, name it in `settings.skip` of `skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-typescript"] } }
```
