# @skmtc/gen-kotlin-jackson

Kotlin models with Jackson annotations, one declaration for each component schema.

## An `allOf` that keeps a `$ref`

The parser merges the members of an `allOf` into one schema, which renders
as one data class. By default the parser keeps a `$ref` that closes a
cycle, and the schema is then an intersection of the `$ref` and the other
members. Kotlin has no intersection type, so the run fails, and the error
names the schema. To have the parser merge each `allOf`, set
`settings.parse.intersections` to `"merge"` in `skmtc.config.json`.

## A union with a discriminator

A `oneOf` or an `anyOf` with a `discriminator`, whose members are each a
`$ref` to an object, is a sealed interface. Each member is a data class
that implements it:

```kotlin
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "kind")
@JsonSubTypes(JsonSubTypes.Type(value = Cat::class, name = "cat"), JsonSubTypes.Type(value = Dog::class, name = "dog"))
sealed interface Pet
```

The `name` of a member is the value of the discriminator that says a JSON
object is that member. It comes from the first of these that gives one:

1. The key of `discriminator.mapping` that points at the member.
2. The one value that the member allows for the property itself, such as
   `kind: { enum: ['cat'] }`.
3. The name of the schema of the member, as OpenAPI has it.

An inline member has the name that the parser gives it, such as
`Pet_oneOf_0`. No JSON has that name as a value. Give such a member an
`enum` of one value for the property, or a key in `mapping`.

## Naming a model

A model is named from its `refName` (the last segment of its `$ref`).

The parser makes each inline object, union, and enum of two values or more
into a component. The key of that component comes from its place, so the
property `gift` of `Order` gives the data class `OrderPropertiesGift` in
its own file. An enum of one value stays in its place, and its type is the
type of its scalar, such as `String`.

Two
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

Write the settings of a model below `main` only. A model has one class, and
each reference to the model names that class. The run reports another
variant as `notSupported` in `manifest.results`, and writes nothing for it.

To make the run fail at the second model, set
`settings.generate.deduplicate` to `none` in `skmtc.config.json`. The run
then fails with `Registered definition mismatch`.
