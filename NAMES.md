# Patterns that are hard to render, by generator

<!-- `deno task names --update` writes this page. Do not edit it. -->

A pattern is a part of a valid OpenAPI document that is hard to write as
code: a property with the key `class`, two keys that give one name, a
component that is a string, a date-time in a path. Skmtc parses each pattern
with no issue. This page shows what each stock generator writes for it.

Each pattern is one entry of [Cake Shop Names](https://github.com/skmtc/skmtc/blob/main/deno/cake-shop/names/README.md), a document of
Skmtc with each pattern once. [The list of patterns](https://github.com/skmtc/skmtc/blob/main/deno/cake-shop/names/patterns.ts) says what each
pattern has and why it needs care. Each generator runs over a document with
only that pattern, in OpenAPI 3.1.

Record: `jsr:@skmtc/core@0.85.1` and `jsr:@skmtc/cake-shop@0.5.0`.

## States

| State | Meaning |
| --- | --- |
| rendered | The generator wrote code for the subject, with no fallback type |
| fallback | The generator wrote code with a fallback type, such as `unknown` in TypeScript |
| no file | The run completed, and it wrote no file for the schema |
| failed | The run failed. The section of the generator has the cause |
| skipped | The generator wrote no file for the operation |

A state says that the generator wrote code. It does not say that the
code compiles, or that it is correct. A fallback type is the correct
code for a pattern with no type, such as the empty schema.

## Model generators

The subject of a pattern is one component schema of it.

| Generator | rendered | fallback | no file | failed | skipped |
| --- | --- | --- | --- | --- | --- |
| gen-arktype | 67 | 3 | 0 | 7 | 0 |
| gen-blood-json | 74 | 3 | 0 | 0 | 0 |
| gen-csharp-stj | 57 | 14 | 6 | 0 | 0 |
| gen-effect-schema | 74 | 3 | 0 | 0 | 0 |
| gen-erlang-json | 66 | 11 | 0 | 0 | 0 |
| gen-go-json | 63 | 12 | 0 | 2 | 0 |
| gen-java-jackson | 66 | 11 | 0 | 0 | 0 |
| gen-php-dto | 68 | 3 | 6 | 0 | 0 |
| gen-pydantic | 73 | 4 | 0 | 0 | 0 |
| gen-ruby-data | 71 | 0 | 6 | 0 | 0 |
| gen-rust-serde | 73 | 4 | 0 | 0 | 0 |
| gen-scala-circe | 67 | 10 | 0 | 0 | 0 |
| gen-swift-codable | 68 | 9 | 0 | 0 | 0 |
| gen-typeddict | 74 | 3 | 0 | 0 | 0 |
| gen-typescript | 74 | 3 | 0 | 0 | 0 |
| gen-valibot | 74 | 3 | 0 | 0 | 0 |
| gen-zod | 74 | 3 | 0 | 0 | 0 |

| Pattern | arktype | blood-json | csharp-stj | effect-schema | erlang-json | go-json | java-jackson | php-dto | pydantic | ruby-data | rust-serde | scala-circe | swift-codable | typeddict | typescript | valibot | zod |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `property-keys-clash-after-change-of-case` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-keys-clash-in-other-order` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `inline-types-whose-places-give-one-name` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-keys-that-differ-only-in-a-symbol` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-key-equal-to-escaped-name-of-another` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-key-equal-to-numbered-name` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `empty-property-key` | rendered | rendered | rendered | rendered | rendered | failed | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-key-not-an-identifier` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-key-that-is-a-number` | rendered | rendered | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-key-with-quote-or-backslash` | rendered | rendered | rendered | rendered | rendered | failed | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `name-with-no-ascii-letter` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-named-as-keyword` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-named-as-built-in-name` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-named-as-member-of-generated-type` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-key-with-capital-letter` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-named-ref` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `property-named-as-additional-properties-field` | rendered | rendered | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `properties-and-additional-properties` | rendered | rendered | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `properties-and-additional-properties-of-reference` | rendered | rendered | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `properties-and-additional-properties-true` | fallback | rendered | fallback | fallback | fallback | rendered | fallback | rendered | fallback | rendered | fallback | fallback | rendered | rendered | fallback | fallback | fallback |
| `map-of-maps` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `required-map-property` | fallback | fallback | fallback | fallback | fallback | fallback | fallback | rendered | fallback | rendered | fallback | fallback | fallback | fallback | fallback | fallback | fallback |
| `read-only-and-write-only-properties` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `nullable-component` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `required-nullable-property` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `nullable-reference-property` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `array-of-nullable-items` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `nullable-array-property` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `object-with-no-required-property` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `scalar-component` | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `array-component` | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `array-component-of-inline-objects` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `any-value-schema` | fallback | fallback | fallback | fallback | fallback | fallback | fallback | fallback | fallback | rendered | fallback | fallback | fallback | fallback | fallback | fallback | fallback |
| `object-with-no-properties` | rendered | fallback | fallback | rendered | fallback | fallback | fallback | rendered | fallback | rendered | fallback | fallback | fallback | fallback | rendered | rendered | rendered |
| `component-that-is-only-a-reference` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `reference-to-reference-component` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-values-not-identifiers` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `nullable-enum-with-null-value` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-value-named-as-keyword` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-value-equal-to-name-of-enum` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-values-clash-after-change-of-case` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-values-with-quotes-and-escapes` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-values-true-false-null-as-strings` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `very-long-enum-value` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `enum-with-only-null` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `integer-enum` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `number-enum` | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `boolean-enum` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `union-of-enum-and-wider-type` | rendered | rendered | fallback | rendered | fallback | fallback | fallback | fallback | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered |
| `inline-enum-of-one-value` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `inline-object-in-inline-object` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `array-of-arrays` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `inline-object-name-close-to-component-name` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `inline-object-named-as-standard-type` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `self-referencing-object` | failed | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `two-objects-that-hold-each-other` | failed | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `array-component-of-itself` | failed | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `two-array-components-that-hold-each-other` | failed | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `map-component-of-itself` | failed | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `object-recursive-through-inline-object-and-map` | failed | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `union-recursive-through-member` | failed | rendered | fallback | rendered | fallback | fallback | fallback | rendered | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered |
| `discriminator-with-mapping` | rendered | rendered | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered |
| `discriminator-with-no-mapping` | rendered | rendered | rendered | rendered | fallback | fallback | fallback | rendered | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered |
| `discriminated-union-with-inline-member` | rendered | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `union-of-scalars` | rendered | rendered | fallback | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered |
| `inline-union-with-mixed-members` | rendered | rendered | fallback | rendered | fallback | fallback | fallback | fallback | rendered | rendered | rendered | fallback | fallback | rendered | rendered | rendered | rendered |
| `union-member-in-two-unions` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `union-member-with-two-discriminator-values` | rendered | rendered | rendered | rendered | fallback | fallback | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `inline-discriminated-union-property` | rendered | rendered | fallback | rendered | fallback | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `all-of-of-two-references` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `model-named-as-class-of-client` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `model-named-as-standard-type` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `model-named-as-library-or-generated-name` | rendered | rendered | fallback | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `model-named-as-keyword` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `model-name-not-a-type-name` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `model-names-clash-after-change-of-case` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `description-read-as-code` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |

## Operation generators

The subject of a pattern is its operation.

| Generator | rendered | fallback | no file | failed | skipped |
| --- | --- | --- | --- | --- | --- |
| gen-blood-http | 71 | 0 | 0 | 0 | 1 |
| gen-csharp-http | 65 | 0 | 0 | 0 | 7 |
| gen-effect-http | 71 | 0 | 0 | 0 | 1 |
| gen-erlang-httpc | 70 | 0 | 0 | 0 | 2 |
| gen-express | 72 | 0 | 0 | 0 | 0 |
| gen-fetch-example | 51 | 0 | 0 | 0 | 21 |
| gen-go-http | 66 | 0 | 0 | 0 | 6 |
| gen-hono | 69 | 0 | 0 | 0 | 3 |
| gen-httpx-pydantic | 70 | 0 | 0 | 0 | 2 |
| gen-java-http | 70 | 0 | 0 | 0 | 2 |
| gen-md-docs | 72 | 0 | 0 | 0 | 0 |
| gen-msw | 72 | 0 | 0 | 0 | 0 |
| gen-php-guzzle | 70 | 0 | 0 | 0 | 2 |
| gen-ruby-faraday | 66 | 0 | 0 | 0 | 6 |
| gen-rust-reqwest | 71 | 0 | 0 | 0 | 1 |
| gen-scala-sttp | 70 | 0 | 0 | 0 | 2 |
| gen-shadcn-form | 7 | 0 | 0 | 0 | 65 |
| gen-shadcn-select | 0 | 0 | 0 | 0 | 72 |
| gen-shadcn-table | 0 | 0 | 0 | 0 | 72 |
| gen-supabase-hono | 71 | 0 | 0 | 0 | 1 |
| gen-swift-urlsession | 70 | 0 | 0 | 0 | 2 |
| gen-tanstack-query-fetch-zod | 65 | 0 | 0 | 0 | 7 |
| gen-tanstack-query-supabase-zod | 65 | 0 | 0 | 0 | 7 |

| Pattern | blood-http | csharp-http | effect-http | erlang-httpc | express | fetch-example | go-http | hono | httpx-pydantic | java-http | md-docs | msw | php-guzzle | ruby-faraday | rust-reqwest | scala-sttp | shadcn-form | shadcn-select | shadcn-table | supabase-hono | swift-urlsession | tanstack-query-fetch-zod | tanstack-query-supabase-zod |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `parameter-same-name-in-path-and-query` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-same-name-in-query-and-header` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-name-equal-to-numbered-name` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameters-clash-after-change-of-case` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `two-path-parameters-clash-after-change-of-case` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-named-body` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-named-as-keyword-or-built-in` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-named-as-local-of-generated-method` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-name-not-an-identifier` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |
| `required-parameter-after-optional` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-description-with-several-lines` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `tag-named-as-member-of-client` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `tag-named-as-member-of-client-in-second-tag` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |
| `tag-named-as-keyword` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `tag-not-an-identifier` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `tags-clash-after-change-of-case` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `tags-clash-after-change-of-case-second` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |
| `operation-with-no-tag` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `head-operation` | rendered | skipped | skipped | skipped | rendered | skipped | skipped | skipped | skipped | skipped | rendered | rendered | skipped | skipped | rendered | skipped | skipped | skipped | skipped | skipped | skipped | skipped | skipped |
| `path-segment-with-no-letter` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `paths-give-one-name` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `paths-give-one-name-second` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `path-with-file-extension-and-two-parameters-in-one-segment` | skipped | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `path-with-asterisk` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `two-success-responses-one-with-no-body` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `lowest-success-status-has-no-body` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |
| `two-success-responses-with-two-schemas` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |
| `success-range-2xx` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `success-status-beside-range-2xx` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `default-response-only` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `default-response-with-no-content` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-array-of-strings` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-is-a-scalar` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-is-a-boolean` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-is-a-map` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-nullable-reference` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-any-value` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |
| `response-date-time` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-inline-union` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-nullable-string` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `response-nullable-integer-enum` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `shared-response-component-with-inline-object` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `inline-object-response` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `json-response-of-another-media-type` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `two-media-types-in-one-response` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `text-response` | rendered | skipped | rendered | skipped | rendered | rendered | skipped | rendered | skipped | skipped | rendered | rendered | skipped | skipped | skipped | skipped | skipped | skipped | skipped | rendered | skipped | rendered | rendered |
| `response-204-with-body` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `informational-status-response` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `inline-object-body` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `json-body-of-another-media-type` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `json-media-type-with-parameter` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `two-media-types-in-one-body` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `optional-body` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `array-body` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `scalar-body` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `required-body-that-can-be-null` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | rendered | rendered | rendered | rendered |
| `body-is-discriminated-union` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `body-on-delete` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `date-time-in-path` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `date-time-in-query` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `array-in-path` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `array-in-header` | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `union-in-path` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `number-in-path-and-query` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `object-in-query` | rendered | skipped | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `object-in-header` | rendered | skipped | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `array-of-objects-in-query` | rendered | skipped | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `inline-enum-in-query` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `integer-enum-parameter` | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `boolean-enum-parameter` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-refers-to-parameter-component` | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |
| `parameter-with-content` | rendered | skipped | rendered | rendered | rendered | rendered | skipped | rendered | rendered | rendered | rendered | rendered | rendered | skipped | rendered | rendered | skipped | skipped | skipped | rendered | rendered | rendered | rendered |

## Does the output compile

For each pattern whose run wrote a file, the checker of the language
compiles the output of that pattern. CI does not run this part: it needs
the tool of each language. `deno task names --compile` writes it.

Compiled with `jsr:@skmtc/core@0.82.0` and `jsr:@skmtc/cake-shop@0.5.0`.

| Generator | Checker | Patterns that compile | Patterns that do not |
| --- | --- | --- | --- |
| gen-arktype | deno | 69 | 1 |
| gen-blood-http | blood | 70 | 1 |
| gen-blood-json | blood | 77 | 0 |
| gen-csharp-http | csharp | 65 | 0 |
| gen-csharp-stj | csharp | 73 | 0 |
| gen-effect-schema | deno | 76 | 1 |
| gen-erlang-httpc | erlang | 70 | 0 |
| gen-erlang-json | erlang | 77 | 0 |
| gen-go-json | go | 72 | 3 |
| gen-java-http | java | 70 | 0 |
| gen-java-jackson | java | 77 | 0 |
| gen-php-dto | php | 73 | 0 |
| gen-php-guzzle | php | 70 | 0 |
| gen-pydantic | python | 77 | 0 |
| gen-ruby-data | ruby | 72 | 1 |
| gen-ruby-faraday | ruby | 66 | 0 |
| gen-rust-reqwest | rust | 71 | 0 |
| gen-rust-serde | rust | 73 | 4 |
| gen-scala-circe | scala | 74 | 3 |
| gen-scala-sttp | scala | 70 | 0 |
| gen-swift-codable | swift | 74 | 3 |
| gen-swift-urlsession | swift | 70 | 0 |
| gen-typeddict | python | 76 | 1 |
| gen-typescript | deno | 76 | 1 |
| gen-valibot | deno | 77 | 0 |
| gen-zod | deno | 77 | 0 |

### gen-arktype: compile

- `model-named-as-standard-type`: TS2300 Duplicate identifier '…'.; TS2395 Individual declarations in merged declaration '…' must be all exported or all local.; TS2440 Import declaration conflicts with local declaration of '…'.; TS2448 Block-scoped variable '…' used before its declaration.; TS7022 '…' implicitly has type '…' because it does not have a type annotation and is referenced directly or indirectly in its own initialize

### gen-blood-http: compile

- `path-with-asterisk`: derive_attr

### gen-effect-schema: compile

- `model-named-as-library-or-generated-name`: TS2300 Duplicate identifier '…'.; TS2395 Individual declarations in merged declaration '…' must be all exported or all local.; TS2440 Import declaration conflicts with local declaration of '…'.; TS2448 Block-scoped variable '…' used before its declaration.; TS7022 '…' implicitly has type '…' because it does not have a type annotation and is referenced directly or indirectly in its own initialize

### gen-go-json: compile

- `array-component-of-itself`: invalid recursive type
- `two-array-components-that-hold-each-other`: invalid recursive type Chain
- `map-component-of-itself`: invalid recursive type

### gen-ruby-data: compile

- `enum-value-named-as-keyword`: LOAD SyntaxError; SYNTAX SyntaxError; WARNING possibly useless use of a literal in void context

### gen-rust-serde: compile

- `enum-value-named-as-keyword`: variant '…' should have an upper camel case name
- `array-component-of-itself`: cycle detected when expanding type alias '…'
- `two-array-components-that-hold-each-other`: cycle detected when expanding type alias '…'
- `map-component-of-itself`: cycle detected when expanding type alias '…'

### gen-scala-circe: compile

- `array-component-of-itself`: Cyclic Error
- `two-array-components-that-hold-each-other`: Cyclic Error
- `map-component-of-itself`: Cyclic Error

### gen-swift-codable: compile

- `array-component-of-itself`: type alias '…' references itself
- `two-array-components-that-hold-each-other`: type alias '…' references itself
- `map-component-of-itself`: type alias '…' references itself

### gen-typeddict: compile

- `empty-property-key`: PYRIGHT Names within a TypedDict cannot be empty (reportGeneralTypeIssues)

### gen-typescript: compile

- `model-named-as-standard-type`: TS2315 Type '…' is not generic.

## Each pattern

- `property-keys-clash-after-change-of-case`: An object has property keys that give one name in the code
- `property-keys-clash-in-other-order`: The same keys as another object, in another order
- `inline-types-whose-places-give-one-name`: Two properties with inline types have keys that give one type name
- `property-keys-that-differ-only-in-a-symbol`: Two property keys differ only in a symbol
- `property-key-equal-to-escaped-name-of-another`: A property key is the name that another key gets after an escape
- `property-key-equal-to-numbered-name`: A property key is the name that the second of two equal names gets
- `empty-property-key`: A property has the empty string as its key
- `property-key-not-an-identifier`: A property key is not a name that code can have
- `property-key-that-is-a-number`: Property keys that are numbers, beside `additionalProperties`
- `property-key-with-quote-or-backslash`: A property key has a quote, an apostrophe, a backslash or a `$`
- `name-with-no-ascii-letter`: Property keys in a script with no case
- `property-named-as-keyword`: A property is named as a keyword or a built-in name of a language
- `property-named-as-built-in-name`: A property is named as a type or a function that the language gives
- `property-named-as-member-of-generated-type`: A property has the name of its own type, or of a member that each generated type has
- `property-key-with-capital-letter`: Property keys that differ from another key only in their first capital letter
- `property-named-ref`: A property has the key `$ref`
- `property-named-as-additional-properties-field`: An object with `additionalProperties` has a property with that name
- `properties-and-additional-properties`: An object has `properties` and `additionalProperties` of a scalar
- `properties-and-additional-properties-of-reference`: An object has `properties` and `additionalProperties` of a reference
- `properties-and-additional-properties-true`: An object has `properties` and `additionalProperties: true`
- `map-of-maps`: A property is a map whose values are maps of a reference
- `required-map-property`: A required property is a map of any value
- `read-only-and-write-only-properties`: An object has a required `readOnly` property and a required `writeOnly` property
- `nullable-component`: A component allows null itself, and another model has a required reference to it
- `required-nullable-property`: A property is required and can be null
- `nullable-reference-property`: A required property is a reference or null
- `array-of-nullable-items`: A property is an array whose items can be null
- `nullable-array-property`: A property is an array that can be null
- `object-with-no-required-property`: An object has no required property
- `scalar-component`: A component is a scalar, and an object refers to each
- `array-component`: A component is an array of strings or of a reference
- `array-component-of-inline-objects`: A component is an array whose items are an inline object
- `any-value-schema`: A component and a property have the empty schema
- `object-with-no-properties`: A component and a property are an object with nothing else
- `component-that-is-only-a-reference`: A component is only a reference to another component
- `reference-to-reference-component`: A component is a reference to a component that is only a reference
- `enum-values-not-identifiers`: A string enum has values that are no names
- `nullable-enum-with-null-value`: A string enum allows null and has `null` in its values
- `enum-value-named-as-keyword`: An enum has values that are keywords of a language
- `enum-value-equal-to-name-of-enum`: An enum has a value that gives the name of the enum itself
- `enum-values-clash-after-change-of-case`: Two values of an enum give one case name
- `enum-values-with-quotes-and-escapes`: An enum has values with characters that code reads as code
- `enum-values-true-false-null-as-strings`: A string enum has the values `true`, `false` and `null`
- `very-long-enum-value`: A string enum has a value of 300 characters
- `enum-with-only-null`: A string enum that allows null has `null` as its only value
- `integer-enum`: An enum has integer values, one of them negative
- `number-enum`: An enum has number values with a fraction
- `boolean-enum`: A property is a boolean enum of one value
- `union-of-enum-and-wider-type`: A property is a union of an enum and a wider type
- `inline-enum-of-one-value`: A property is an inline enum of one value, with the name of its model
- `inline-object-in-inline-object`: A property is an inline object with an inline object in it
- `array-of-arrays`: A property is an array of arrays of a reference
- `inline-object-name-close-to-component-name`: A component has the name that an inline object of another component gets
- `inline-object-named-as-standard-type`: Inline object properties have keys that give the name of a standard type
- `self-referencing-object`: An object has a required property that refers to the object itself
- `two-objects-that-hold-each-other`: Two objects refer to each other
- `array-component-of-itself`: A component is an array whose items refer to the component itself
- `two-array-components-that-hold-each-other`: Two array components refer to each other in their items
- `map-component-of-itself`: A component is a map whose values refer to the component itself
- `object-recursive-through-inline-object-and-map`: An object holds itself through an inline object and through a map
- `union-recursive-through-member`: A union has itself in one of its members
- `discriminator-with-mapping`: A discriminator has a mapping with two keys for one schema, and a value that is a bare name
- `discriminator-with-no-mapping`: A discriminator has no mapping
- `discriminated-union-with-inline-member`: A union with a discriminator has a member that is an inline object
- `union-of-scalars`: A component and a property are a union of a string and an integer
- `inline-union-with-mixed-members`: A property is an inline union of a string, a number, an array and two inline objects
- `union-member-in-two-unions`: One model is a member of two unions, with another discriminator in each
- `union-member-with-two-discriminator-values`: A member of a union with a discriminator allows two values for that property
- `inline-discriminated-union-property`: A property is an inline union with a discriminator
- `all-of-of-two-references`: A component is an `allOf` of two references and an inline object
- `model-named-as-class-of-client`: Models have the names of classes that a hand-written client declares
- `model-named-as-standard-type`: Models have the names of types that generated code reads with no path
- `model-named-as-library-or-generated-name`: Models have the names of types of a library, or of what each generated file declares
- `model-named-as-keyword`: Models have the names of keywords
- `model-name-not-a-type-name`: Component keys are no type names as they are
- `model-names-clash-after-change-of-case`: Two component keys give one type name
- `description-read-as-code`: Descriptions have text that a language reads as code in a comment
- `parameter-same-name-in-path-and-query`: A path parameter and a query parameter have the same name
- `parameter-same-name-in-query-and-header`: A query parameter, a header parameter and a cookie parameter have the same name
- `parameter-name-equal-to-numbered-name`: A parameter has the name that the second of two equal names gets
- `parameters-clash-after-change-of-case`: Two parameters have names that give one name in the code
- `two-path-parameters-clash-after-change-of-case`: A path has two parameters whose names give one name in the code
- `parameter-named-body`: A parameter is named `body`, beside a request body
- `parameter-named-as-keyword-or-built-in`: Parameters are named as keywords and built-in names
- `parameter-named-as-local-of-generated-method`: Parameters have the names of what a generated method reads itself
- `parameter-name-not-an-identifier`: Parameter names have a hyphen, brackets, a dot, a `$` or a leading digit
- `required-parameter-after-optional`: A required parameter comes after one that can be absent
- `parameter-description-with-several-lines`: A parameter and an operation have a description with a line break
- `tag-named-as-member-of-client`: Tags have the names of members of a hand-written client
- `tag-named-as-member-of-client-in-second-tag`: An operation has two tags, each the name of a member of a client
- `tag-named-as-keyword`: A tag is a keyword
- `tag-not-an-identifier`: A tag has a hyphen and a space
- `tags-clash-after-change-of-case`: Two tags give one service name
- `tags-clash-after-change-of-case-second`: The second of two tags that give one service name
- `operation-with-no-tag`: An operation has no tag
- `head-operation`: A path has a HEAD operation
- `path-segment-with-no-letter`: The first segment of a path has no letter and no digit
- `paths-give-one-name`: Two paths give one name for an operation
- `paths-give-one-name-second`: The second of two paths that give one name for an operation
- `path-with-file-extension-and-two-parameters-in-one-segment`: A path segment has two parameters and a file extension
- `path-with-asterisk`: The literal part of a path has a `*`
- `two-success-responses-one-with-no-body`: A success response with JSON, and a second success response with no body
- `lowest-success-status-has-no-body`: The lowest success status has no body, and a higher one has a body
- `two-success-responses-with-two-schemas`: Two success statuses have two schemas
- `success-range-2xx`: A success response is given as the range `2XX`
- `success-status-beside-range-2xx`: A status with a body, beside the range `2XX` with none
- `default-response-only`: The only response is `default`, with a body
- `default-response-with-no-content`: A success status, and a `default` response with no content
- `response-array-of-strings`: A response is an inline array of strings
- `response-is-a-scalar`: Responses are a plain integer, a string, a boolean and a number
- `response-is-a-boolean`: A response is a plain boolean
- `response-is-a-map`: A response is an inline map of a reference
- `response-nullable-reference`: A response is a reference or null
- `response-any-value`: A response has the empty schema
- `response-date-time`: A response is a string with the format `date-time`
- `response-inline-union`: A response is an inline union of a string and an integer
- `response-nullable-string`: A response is a string that can be null
- `response-nullable-integer-enum`: A response is an inline integer enum that can be null
- `shared-response-component-with-inline-object`: Two operations in two tags refer to one response component with an inline object
- `inline-object-response`: A response is an inline object with a property that refers to a component
- `json-response-of-another-media-type`: Responses have the media types `application/problem+json` and `application/vnd.cake.v1+json`
- `two-media-types-in-one-response`: One response has JSON and plain text
- `text-response`: A success response is plain text
- `response-204-with-body`: A `204` response has content
- `informational-status-response`: An operation declares a `100` response
- `inline-object-body`: A request body is an inline object that reads a component
- `json-body-of-another-media-type`: A request body has the media type `application/merge-patch+json`
- `json-media-type-with-parameter`: A request body has the media type `application/json; charset=utf-8`
- `two-media-types-in-one-body`: A request body has JSON and a form
- `optional-body`: A request body is not required
- `array-body`: A request body is a JSON array of a reference
- `scalar-body`: A request body is a JSON string
- `required-body-that-can-be-null`: A required request body is a reference or null
- `body-is-discriminated-union`: A request body refers to a union with a discriminator
- `body-on-delete`: A DELETE operation has a request body
- `date-time-in-path`: A path parameter is a date-time
- `date-time-in-query`: A query parameter is a date-time, and one is a date
- `array-in-path`: A path parameter is an array
- `array-in-header`: A header parameter is an array, and a query parameter is an array of integers
- `union-in-path`: A path parameter and a query parameter are a union of a string and an integer
- `number-in-path-and-query`: Parameters in the path and the query are numbers
- `object-in-query`: A query parameter is an object with properties, and one is a map
- `object-in-header`: A header parameter is an object, and one is a map
- `array-of-objects-in-query`: A query parameter is an array of objects
- `inline-enum-in-query`: A query parameter is an inline string enum
- `integer-enum-parameter`: A parameter in the path and one in the query are inline integer enums
- `boolean-enum-parameter`: A parameter in the query and one in a header are boolean enums of one value
- `parameter-refers-to-parameter-component`: Two operations refer to one parameter component
- `parameter-with-content`: A query parameter has `content` with JSON, and no `schema`

## Each generator

The patterns that a generator does not render.

### gen-arktype

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `self-referencing-object`: failed: … is recursive, which gen-… cannot render
- `two-objects-that-hold-each-other`: failed: … is recursive, which gen-… cannot render
- `array-component-of-itself`: failed: … is recursive, which gen-… cannot render
- `two-array-components-that-hold-each-other`: failed: … is recursive, which gen-… cannot render
- `map-component-of-itself`: failed: … is recursive, which gen-… cannot render
- `object-recursive-through-inline-object-and-map`: failed: … is recursive, which gen-… cannot render
- `union-recursive-through-member`: failed: … is recursive, which gen-… cannot render

### gen-blood-http

- `path-with-file-extension-and-two-parameters-in-one-segment`: skipped

### gen-blood-json

- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback

### gen-csharp-http

- `head-operation`: skipped
- `text-response`: skipped
- `array-in-header`: skipped
- `object-in-query`: skipped
- `object-in-header`: skipped
- `array-of-objects-in-query`: skipped
- `parameter-with-content`: skipped

### gen-csharp-stj

- `property-key-that-is-a-number`: fallback
- `property-named-as-additional-properties-field`: fallback
- `properties-and-additional-properties`: fallback
- `properties-and-additional-properties-of-reference`: fallback
- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `scalar-component`: no file
- `array-component`: no file
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback
- `number-enum`: no file
- `union-of-enum-and-wider-type`: fallback
- `array-component-of-itself`: no file
- `two-array-components-that-hold-each-other`: no file
- `map-component-of-itself`: no file
- `union-recursive-through-member`: fallback
- `union-of-scalars`: fallback
- `inline-union-with-mixed-members`: fallback
- `inline-discriminated-union-property`: fallback
- `model-named-as-library-or-generated-name`: fallback

### gen-effect-http

- `head-operation`: skipped

### gen-effect-schema

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback

### gen-erlang-httpc

- `head-operation`: skipped
- `text-response`: skipped

### gen-erlang-json

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback
- `union-of-enum-and-wider-type`: fallback
- `union-recursive-through-member`: fallback
- `discriminator-with-no-mapping`: fallback
- `discriminated-union-with-inline-member`: fallback
- `inline-union-with-mixed-members`: fallback
- `union-member-with-two-discriminator-values`: fallback
- `inline-discriminated-union-property`: fallback

### gen-express

Each case is rendered.

### gen-fetch-example

- `parameter-same-name-in-path-and-query`: skipped
- `parameter-name-equal-to-numbered-name`: skipped
- `parameters-clash-after-change-of-case`: skipped
- `two-path-parameters-clash-after-change-of-case`: skipped
- `parameter-named-as-keyword-or-built-in`: skipped
- `parameter-named-as-local-of-generated-method`: skipped
- `parameter-name-not-an-identifier`: skipped
- `head-operation`: skipped
- `path-with-file-extension-and-two-parameters-in-one-segment`: skipped
- `lowest-success-status-has-no-body`: skipped
- `response-204-with-body`: skipped
- `json-body-of-another-media-type`: skipped
- `array-body`: skipped
- `scalar-body`: skipped
- `required-body-that-can-be-null`: skipped
- `body-on-delete`: skipped
- `date-time-in-path`: skipped
- `array-in-path`: skipped
- `union-in-path`: skipped
- `number-in-path-and-query`: skipped
- `integer-enum-parameter`: skipped

### gen-go-http

- `head-operation`: skipped
- `text-response`: skipped
- `object-in-query`: skipped
- `object-in-header`: skipped
- `array-of-objects-in-query`: skipped
- `parameter-with-content`: skipped

### gen-go-json

- `empty-property-key`: failed: … has the property "…", which encoding/json cannot read from a struct tag
- `property-key-with-quote-or-backslash`: failed: … has the property "…"quoted\"…", which encoding/json cannot read from a struct tag
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback
- `union-of-enum-and-wider-type`: fallback
- `union-recursive-through-member`: fallback
- `discriminator-with-mapping`: fallback
- `discriminator-with-no-mapping`: fallback
- `discriminated-union-with-inline-member`: fallback
- `union-of-scalars`: fallback
- `inline-union-with-mixed-members`: fallback
- `union-member-with-two-discriminator-values`: fallback
- `inline-discriminated-union-property`: fallback

### gen-hono

- `head-operation`: skipped
- `success-range-2xx`: skipped
- `default-response-only`: skipped

### gen-httpx-pydantic

- `head-operation`: skipped
- `text-response`: skipped

### gen-java-http

- `head-operation`: skipped
- `text-response`: skipped

### gen-java-jackson

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback
- `union-of-enum-and-wider-type`: fallback
- `union-recursive-through-member`: fallback
- `discriminator-with-mapping`: fallback
- `discriminator-with-no-mapping`: fallback
- `union-of-scalars`: fallback
- `inline-union-with-mixed-members`: fallback
- `union-member-with-two-discriminator-values`: fallback

### gen-md-docs

Each case is rendered.

### gen-msw

Each case is rendered.

### gen-php-dto

- `scalar-component`: no file
- `array-component`: no file
- `any-value-schema`: fallback
- `number-enum`: no file
- `union-of-enum-and-wider-type`: fallback
- `array-component-of-itself`: no file
- `two-array-components-that-hold-each-other`: no file
- `map-component-of-itself`: no file
- `inline-union-with-mixed-members`: fallback

### gen-php-guzzle

- `head-operation`: skipped
- `text-response`: skipped

### gen-pydantic

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback

### gen-ruby-data

- `scalar-component`: no file
- `array-component`: no file
- `number-enum`: no file
- `array-component-of-itself`: no file
- `two-array-components-that-hold-each-other`: no file
- `map-component-of-itself`: no file

### gen-ruby-faraday

- `head-operation`: skipped
- `text-response`: skipped
- `object-in-query`: skipped
- `object-in-header`: skipped
- `array-of-objects-in-query`: skipped
- `parameter-with-content`: skipped

### gen-rust-reqwest

- `text-response`: skipped

### gen-rust-serde

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback

### gen-scala-circe

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback
- `union-of-enum-and-wider-type`: fallback
- `union-recursive-through-member`: fallback
- `discriminator-with-mapping`: fallback
- `discriminator-with-no-mapping`: fallback
- `union-of-scalars`: fallback
- `inline-union-with-mixed-members`: fallback

### gen-scala-sttp

- `head-operation`: skipped
- `text-response`: skipped

### gen-shadcn-form

- `parameter-same-name-in-path-and-query`: skipped
- `parameter-same-name-in-query-and-header`: skipped
- `parameter-name-equal-to-numbered-name`: skipped
- `parameters-clash-after-change-of-case`: skipped
- `two-path-parameters-clash-after-change-of-case`: skipped
- `parameter-named-as-keyword-or-built-in`: skipped
- `parameter-named-as-local-of-generated-method`: skipped
- `parameter-name-not-an-identifier`: skipped
- `required-parameter-after-optional`: skipped
- `parameter-description-with-several-lines`: skipped
- `tag-named-as-member-of-client`: skipped
- `tag-named-as-member-of-client-in-second-tag`: skipped
- `tag-named-as-keyword`: skipped
- `tag-not-an-identifier`: skipped
- `tags-clash-after-change-of-case`: skipped
- `tags-clash-after-change-of-case-second`: skipped
- `operation-with-no-tag`: skipped
- `head-operation`: skipped
- `path-segment-with-no-letter`: skipped
- `paths-give-one-name`: skipped
- `paths-give-one-name-second`: skipped
- `path-with-file-extension-and-two-parameters-in-one-segment`: skipped
- `path-with-asterisk`: skipped
- `two-success-responses-one-with-no-body`: skipped
- `lowest-success-status-has-no-body`: skipped
- `two-success-responses-with-two-schemas`: skipped
- `success-range-2xx`: skipped
- `success-status-beside-range-2xx`: skipped
- `default-response-only`: skipped
- `default-response-with-no-content`: skipped
- `response-array-of-strings`: skipped
- `response-is-a-scalar`: skipped
- `response-is-a-boolean`: skipped
- `response-is-a-map`: skipped
- `response-nullable-reference`: skipped
- `response-any-value`: skipped
- `response-date-time`: skipped
- `response-inline-union`: skipped
- `response-nullable-string`: skipped
- `response-nullable-integer-enum`: skipped
- `shared-response-component-with-inline-object`: skipped
- `inline-object-response`: skipped
- `json-response-of-another-media-type`: skipped
- `two-media-types-in-one-response`: skipped
- `text-response`: skipped
- `response-204-with-body`: skipped
- `informational-status-response`: skipped
- `array-body`: skipped
- `scalar-body`: skipped
- `body-is-discriminated-union`: skipped
- `body-on-delete`: skipped
- `date-time-in-path`: skipped
- `date-time-in-query`: skipped
- `array-in-path`: skipped
- `array-in-header`: skipped
- `union-in-path`: skipped
- `number-in-path-and-query`: skipped
- `object-in-query`: skipped
- `object-in-header`: skipped
- `array-of-objects-in-query`: skipped
- `inline-enum-in-query`: skipped
- `integer-enum-parameter`: skipped
- `boolean-enum-parameter`: skipped
- `parameter-refers-to-parameter-component`: skipped
- `parameter-with-content`: skipped

### gen-shadcn-select

- `parameter-same-name-in-path-and-query`: skipped
- `parameter-same-name-in-query-and-header`: skipped
- `parameter-name-equal-to-numbered-name`: skipped
- `parameters-clash-after-change-of-case`: skipped
- `two-path-parameters-clash-after-change-of-case`: skipped
- `parameter-named-body`: skipped
- `parameter-named-as-keyword-or-built-in`: skipped
- `parameter-named-as-local-of-generated-method`: skipped
- `parameter-name-not-an-identifier`: skipped
- `required-parameter-after-optional`: skipped
- `parameter-description-with-several-lines`: skipped
- `tag-named-as-member-of-client`: skipped
- `tag-named-as-member-of-client-in-second-tag`: skipped
- `tag-named-as-keyword`: skipped
- `tag-not-an-identifier`: skipped
- `tags-clash-after-change-of-case`: skipped
- `tags-clash-after-change-of-case-second`: skipped
- `operation-with-no-tag`: skipped
- `head-operation`: skipped
- `path-segment-with-no-letter`: skipped
- `paths-give-one-name`: skipped
- `paths-give-one-name-second`: skipped
- `path-with-file-extension-and-two-parameters-in-one-segment`: skipped
- `path-with-asterisk`: skipped
- `two-success-responses-one-with-no-body`: skipped
- `lowest-success-status-has-no-body`: skipped
- `two-success-responses-with-two-schemas`: skipped
- `success-range-2xx`: skipped
- `success-status-beside-range-2xx`: skipped
- `default-response-only`: skipped
- `default-response-with-no-content`: skipped
- `response-array-of-strings`: skipped
- `response-is-a-scalar`: skipped
- `response-is-a-boolean`: skipped
- `response-is-a-map`: skipped
- `response-nullable-reference`: skipped
- `response-any-value`: skipped
- `response-date-time`: skipped
- `response-inline-union`: skipped
- `response-nullable-string`: skipped
- `response-nullable-integer-enum`: skipped
- `shared-response-component-with-inline-object`: skipped
- `inline-object-response`: skipped
- `json-response-of-another-media-type`: skipped
- `two-media-types-in-one-response`: skipped
- `text-response`: skipped
- `response-204-with-body`: skipped
- `informational-status-response`: skipped
- `inline-object-body`: skipped
- `json-body-of-another-media-type`: skipped
- `json-media-type-with-parameter`: skipped
- `two-media-types-in-one-body`: skipped
- `optional-body`: skipped
- `array-body`: skipped
- `scalar-body`: skipped
- `required-body-that-can-be-null`: skipped
- `body-is-discriminated-union`: skipped
- `body-on-delete`: skipped
- `date-time-in-path`: skipped
- `date-time-in-query`: skipped
- `array-in-path`: skipped
- `array-in-header`: skipped
- `union-in-path`: skipped
- `number-in-path-and-query`: skipped
- `object-in-query`: skipped
- `object-in-header`: skipped
- `array-of-objects-in-query`: skipped
- `inline-enum-in-query`: skipped
- `integer-enum-parameter`: skipped
- `boolean-enum-parameter`: skipped
- `parameter-refers-to-parameter-component`: skipped
- `parameter-with-content`: skipped

### gen-shadcn-table

- `parameter-same-name-in-path-and-query`: skipped
- `parameter-same-name-in-query-and-header`: skipped
- `parameter-name-equal-to-numbered-name`: skipped
- `parameters-clash-after-change-of-case`: skipped
- `two-path-parameters-clash-after-change-of-case`: skipped
- `parameter-named-body`: skipped
- `parameter-named-as-keyword-or-built-in`: skipped
- `parameter-named-as-local-of-generated-method`: skipped
- `parameter-name-not-an-identifier`: skipped
- `required-parameter-after-optional`: skipped
- `parameter-description-with-several-lines`: skipped
- `tag-named-as-member-of-client`: skipped
- `tag-named-as-member-of-client-in-second-tag`: skipped
- `tag-named-as-keyword`: skipped
- `tag-not-an-identifier`: skipped
- `tags-clash-after-change-of-case`: skipped
- `tags-clash-after-change-of-case-second`: skipped
- `operation-with-no-tag`: skipped
- `head-operation`: skipped
- `path-segment-with-no-letter`: skipped
- `paths-give-one-name`: skipped
- `paths-give-one-name-second`: skipped
- `path-with-file-extension-and-two-parameters-in-one-segment`: skipped
- `path-with-asterisk`: skipped
- `two-success-responses-one-with-no-body`: skipped
- `lowest-success-status-has-no-body`: skipped
- `two-success-responses-with-two-schemas`: skipped
- `success-range-2xx`: skipped
- `success-status-beside-range-2xx`: skipped
- `default-response-only`: skipped
- `default-response-with-no-content`: skipped
- `response-array-of-strings`: skipped
- `response-is-a-scalar`: skipped
- `response-is-a-boolean`: skipped
- `response-is-a-map`: skipped
- `response-nullable-reference`: skipped
- `response-any-value`: skipped
- `response-date-time`: skipped
- `response-inline-union`: skipped
- `response-nullable-string`: skipped
- `response-nullable-integer-enum`: skipped
- `shared-response-component-with-inline-object`: skipped
- `inline-object-response`: skipped
- `json-response-of-another-media-type`: skipped
- `two-media-types-in-one-response`: skipped
- `text-response`: skipped
- `response-204-with-body`: skipped
- `informational-status-response`: skipped
- `inline-object-body`: skipped
- `json-body-of-another-media-type`: skipped
- `json-media-type-with-parameter`: skipped
- `two-media-types-in-one-body`: skipped
- `optional-body`: skipped
- `array-body`: skipped
- `scalar-body`: skipped
- `required-body-that-can-be-null`: skipped
- `body-is-discriminated-union`: skipped
- `body-on-delete`: skipped
- `date-time-in-path`: skipped
- `date-time-in-query`: skipped
- `array-in-path`: skipped
- `array-in-header`: skipped
- `union-in-path`: skipped
- `number-in-path-and-query`: skipped
- `object-in-query`: skipped
- `object-in-header`: skipped
- `array-of-objects-in-query`: skipped
- `inline-enum-in-query`: skipped
- `integer-enum-parameter`: skipped
- `boolean-enum-parameter`: skipped
- `parameter-refers-to-parameter-component`: skipped
- `parameter-with-content`: skipped

### gen-supabase-hono

- `head-operation`: skipped

### gen-swift-codable

- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback
- `union-of-enum-and-wider-type`: fallback
- `union-recursive-through-member`: fallback
- `discriminator-with-mapping`: fallback
- `discriminator-with-no-mapping`: fallback
- `union-of-scalars`: fallback
- `inline-union-with-mixed-members`: fallback

### gen-swift-urlsession

- `head-operation`: skipped
- `text-response`: skipped

### gen-tanstack-query-fetch-zod

- `parameter-name-not-an-identifier`: skipped
- `tag-named-as-member-of-client-in-second-tag`: skipped
- `tags-clash-after-change-of-case-second`: skipped
- `head-operation`: skipped
- `lowest-success-status-has-no-body`: skipped
- `two-success-responses-with-two-schemas`: skipped
- `response-any-value`: skipped

### gen-tanstack-query-supabase-zod

- `parameter-name-not-an-identifier`: skipped
- `tag-named-as-member-of-client-in-second-tag`: skipped
- `tags-clash-after-change-of-case-second`: skipped
- `head-operation`: skipped
- `lowest-success-status-has-no-body`: skipped
- `two-success-responses-with-two-schemas`: skipped
- `response-any-value`: skipped

### gen-typeddict

- `required-map-property`: fallback
- `any-value-schema`: fallback
- `object-with-no-properties`: fallback

### gen-typescript

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback

### gen-valibot

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback

### gen-zod

- `properties-and-additional-properties-true`: fallback
- `required-map-property`: fallback
- `any-value-schema`: fallback
