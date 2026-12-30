# OpenAPI edge cases, by generator

<!-- `deno task edge-cases --update` writes this page. Do not edit it. -->

An edge case is a place in an OpenAPI document where the result of a run
can surprise its author. This page shows what each stock generator writes
for each edge case. The link of a case goes to its entry on the reference
page, which says what Skmtc does with the case and why.

Each case is one site of Cake Shop Full, the example API of Skmtc
with one site for each edge case. Each generator runs over a document
with only that site. The column "Version" is the OpenAPI version of the
document.

Record: `jsr:@skmtc/core@0.87.0` and `jsr:@skmtc/cake-shop@0.5.0`.

## States

| State | Meaning |
| --- | --- |
| rendered | The generator wrote code for the subject, with no fallback type |
| fallback | The generator wrote code with a fallback type, such as `unknown` in TypeScript |
| no file | The run completed, and it wrote no file for the schema |
| failed | The run failed. The section of the generator has the cause |
| skipped | The generator wrote no file for the operation |

A state says what the generator wrote. It does not say that the code is
the code you expect: read the entry of the case for what Skmtc does.

## Model generators

The subject of a case is the component schema that has the case.

| Case | Version | arktype | blood-json | csharp-stj | effect-schema | erlang-json | go-json | java-jackson | php-dto | pydantic | ruby-data | rust-serde | scala-circe | swift-codable | typeddict | typescript | valibot | zod |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [`nullable-beside-single-allof`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-nullable-beside-single-allof) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `allof-one-member-allows-null` | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `type-beside-kept-ref-to-nullable` | 3.2 | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | rendered | rendered | rendered |
| [`nullable-enum-without-null`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-nullable-enum-without-null) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`enum-null-without-nullable`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-enum-null-without-nullable) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`integer-enum-of-strings`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-enum-type-mismatch) | 3.2 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`nullable-beside-ref-3-0`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-nullable-beside-ref) | 3.0 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`nullable-beside-ref-3-1`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-nullable-in-3-1) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`nullable-beside-type-3-1`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-nullable-in-3-1) | 3.2 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`null-type-member-3-0`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-null-type-in-3-0) | 3.0 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`type-list-3-0`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-type-list-in-3-0) | 3.0 | fallback | fallback | no file | fallback | fallback | fallback | fallback | no file | fallback | no file | fallback | fallback | fallback | fallback | fallback | fallback | fallback |
| [`properties-without-type-3-0`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-properties-without-type) | 3.0 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`properties-without-type-3-1`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-properties-without-type) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`items-without-type`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-items-without-type) | 3.2 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`string-keyword-without-type`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-keyword-without-type) | 3.2 | fallback | fallback | no file | fallback | fallback | fallback | fallback | no file | fallback | no file | fallback | fallback | fallback | fallback | fallback | fallback | fallback |
| [`required-without-type`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-keyword-without-type) | 3.2 | fallback | fallback | no file | fallback | fallback | fallback | fallback | no file | fallback | no file | fallback | fallback | fallback | fallback | fallback | fallback | fallback |
| [`required-boolean`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-required-boolean) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`default-string-on-number`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-default-type-mismatch) | 3.2 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`const-3-0`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-const-in-3-0) | 3.0 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`numeric-exclusive-minimum-3-0`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-exclusive-bound-number) | 3.0 | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file |
| [`additional-properties-false-beside-merging-allof`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-additional-properties-beside-allof) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`additional-properties-false-beside-kept-ref-allof`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-additional-properties-beside-allof) | 3.2 | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | rendered | rendered | rendered |
| [`type-beside-single-allof-same-type`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-type-beside-single-ref) | 3.2 | failed | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`type-beside-single-anyof-same-type`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-type-beside-single-ref) | 3.2 | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | failed | rendered | rendered | rendered |
| [`type-beside-single-allof-to-nullable`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-type-beside-single-ref) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`narrowing-type-beside-single-allof`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-type-beside-single-ref) | 3.2 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`not`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-not) | 3.2 | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file |
| [`keyword-with-no-form`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-keyword-not-read) | 3.2 | rendered | fallback | no file | rendered | fallback | fallback | fallback | no file | fallback | no file | fallback | fallback | fallback | fallback | rendered | rendered | rendered |
| [`discriminator-without-union`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-keyword-not-read) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`unevaluated-properties-beside-allof`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-keyword-not-read) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| [`default-null-not-nullable`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-default-type-mismatch) | 3.2 | rendered | rendered | no file | rendered | rendered | rendered | rendered | no file | rendered | no file | rendered | rendered | rendered | rendered | rendered | rendered | rendered |
| `ref-to-another-file` | 3.2 | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file | no file |

## Operation generators

The subject of a case is the operation that has the case.

| Case | Version | blood-http | csharp-http | effect-http | erlang-httpc | express | fetch-example | go-http | hono | httpx-pydantic | java-http | md-docs | msw | php-guzzle | ruby-faraday | rust-reqwest | scala-sttp | shadcn-form | shadcn-select | shadcn-table | supabase-hono | swift-urlsession | tanstack-query-fetch-zod | tanstack-query-supabase-zod |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [`callbacks`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-callbacks) | 3.2 | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | rendered | skipped | skipped | skipped | rendered | rendered | skipped | skipped |

## Cases with no subject

The site of each of these cases is no schema and no operation, so no
generator takes it as a subject.

- [`additional-operations`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-additional-operations): a path with additionalOperations
- [`mutual-tls`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-mutual-tls): a security scheme of the type mutualTLS

## Each generator

The cases that a generator does not render.

### gen-arktype

- `type-beside-kept-ref-to-nullable`: failed: … is recursive, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is recursive, which gen-… cannot render
- `type-beside-single-allof-same-type`: failed: … is recursive, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is recursive, which gen-… cannot render
- `not`: no file
- `ref-to-another-file`: no file

### gen-blood-http

Each case is rendered.

### gen-blood-json

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-csharp-http

Each case is rendered.

### gen-csharp-stj

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `integer-enum-of-strings`: no file
- `nullable-beside-type-3-1`: no file
- `type-list-3-0`: no file
- `items-without-type`: no file
- `string-keyword-without-type`: no file
- `required-without-type`: no file
- `default-string-on-number`: no file
- `const-3-0`: no file
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `narrowing-type-beside-single-allof`: no file
- `not`: no file
- `keyword-with-no-form`: no file
- `default-null-not-nullable`: no file
- `ref-to-another-file`: no file

### gen-effect-http

Each case is rendered.

### gen-effect-schema

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `ref-to-another-file`: no file

### gen-erlang-httpc

Each case is rendered.

### gen-erlang-json

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-express

Each case is rendered.

### gen-fetch-example

Each case is rendered.

### gen-go-http

Each case is rendered.

### gen-go-json

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-hono

Each case is rendered.

### gen-httpx-pydantic

Each case is rendered.

### gen-java-http

Each case is rendered.

### gen-java-jackson

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-md-docs

Each case is rendered.

### gen-msw

Each case is rendered.

### gen-php-dto

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `integer-enum-of-strings`: no file
- `nullable-beside-ref-3-0`: no file
- `nullable-beside-type-3-1`: no file
- `type-list-3-0`: no file
- `items-without-type`: no file
- `string-keyword-without-type`: no file
- `required-without-type`: no file
- `default-string-on-number`: no file
- `const-3-0`: no file
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `narrowing-type-beside-single-allof`: no file
- `not`: no file
- `keyword-with-no-form`: no file
- `default-null-not-nullable`: no file
- `ref-to-another-file`: no file

### gen-php-guzzle

Each case is rendered.

### gen-pydantic

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-ruby-data

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `integer-enum-of-strings`: no file
- `nullable-beside-type-3-1`: no file
- `type-list-3-0`: no file
- `items-without-type`: no file
- `string-keyword-without-type`: no file
- `required-without-type`: no file
- `default-string-on-number`: no file
- `const-3-0`: no file
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `narrowing-type-beside-single-allof`: no file
- `not`: no file
- `keyword-with-no-form`: no file
- `default-null-not-nullable`: no file
- `ref-to-another-file`: no file

### gen-ruby-faraday

Each case is rendered.

### gen-rust-reqwest

Each case is rendered.

### gen-rust-serde

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-scala-circe

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-scala-sttp

Each case is rendered.

### gen-shadcn-form

- `callbacks`: skipped

### gen-shadcn-select

- `callbacks`: skipped

### gen-shadcn-table

- `callbacks`: skipped

### gen-supabase-hono

Each case is rendered.

### gen-swift-codable

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-swift-urlsession

Each case is rendered.

### gen-tanstack-query-fetch-zod

- `callbacks`: skipped

### gen-tanstack-query-supabase-zod

- `callbacks`: skipped

### gen-typeddict

- `type-beside-kept-ref-to-nullable`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `additional-properties-false-beside-kept-ref-allof`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `type-beside-single-anyof-same-type`: failed: … is an allOf that keeps a $ref, which gen-… cannot render
- `not`: no file
- `keyword-with-no-form`: fallback
- `ref-to-another-file`: no file

### gen-typescript

- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `not`: no file
- `ref-to-another-file`: no file

### gen-valibot

- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `not`: no file
- `ref-to-another-file`: no file

### gen-zod

- `type-list-3-0`: fallback
- `string-keyword-without-type`: fallback
- `required-without-type`: fallback
- `numeric-exclusive-minimum-3-0`: no file
- `not`: no file
- `ref-to-another-file`: no file
