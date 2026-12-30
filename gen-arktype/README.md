# @skmtc/gen-arktype

An [ArkType](https://arktype.io) `type` for each component schema.

The parser makes each nested object, union, intersection and map, and each
enum of two values or more, a component. Its name comes from its place: the
property `address` of `User` is `User_properties_address`. It gets a `type`
and a file of its own, `userPropertiesAddress` in
`@/types/userPropertiesAddress.generated.ts`, and `User` imports it.

## Strings

- **Formats**: a format that ArkType has an exact keyword for gets that
  keyword: `string.email`, `string.url`, `string.ip.v4` and `string.ip.v6`.
  `src/formats.ts` lists each format, and says why `date-time`, `date` and
  `uuid` stay `string`.
- **Lengths**: `1 <= string <= 20`.
- **Patterns**: a `RegExp` beside the string, `["string", "&", /^a+$/u]`,
  because ArkType's string syntax has no regex flags. The `u` flag is set when
  the pattern compiles with it. A pattern that JavaScript cannot compile is
  not checked. A comment and a warning name it.
- **Enums** drop the format, length and pattern checks: an enum lists every
  value it accepts.

Since 0.3.0 the output checks formats, lengths and patterns, so it is
stricter: a value outside them passed before and fails now.

## OpenAPI edge cases

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-arktype)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-arktype
```

Edit the source in `.skmtc/<project>/gen-arktype/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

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
      "@skmtc/gen-arktype": {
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

Write the settings of a model below `main` only. A model has one type, and
each reference to the model names that type. The run reports another
variant as `notSupported` in `manifest.results`, and writes nothing for it.

To make the run fail at the second model, set
`settings.generate.deduplicate` to `none` in `skmtc.config.json`. The run
then fails with `Registered definition mismatch`.
