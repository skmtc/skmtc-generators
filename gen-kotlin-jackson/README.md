# @skmtc/gen-kotlin-jackson

Kotlin models with Jackson annotations, one declaration for each component schema.

## An `allOf` that keeps a `$ref`

The parser merges the members of an `allOf` into one schema, which renders
as one data class. By default the parser keeps a `$ref` that closes a
cycle, and the schema is then an intersection of the `$ref` and the other
members. Kotlin has no intersection type, so the run fails, and the error
names the schema. To have the parser merge each `allOf`, set
`settings.parse.intersections` to `"merge"` in `skmtc.config.json`.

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
      "@skmtc/gen-kotlin-jackson": {
        // A component is keyed by its name, any other target by its whole pointer.
        "Pet": { "main": { "name": "UpperPet" } },
        "#/components/schemas/B/properties/disk": { "main": { "name": "WebServiceDisk" } }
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
