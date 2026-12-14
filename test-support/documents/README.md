# Test documents

The OpenAPI documents that the tests of the generators run over. Each
generator had its own copies in its `test/` folder. They are here so that a
person can see all of them in one place, and see where two of them differ.

A test imports a document by its file name, without `.ts`:

```ts
import { petstore } from '@skmtc/test-support/documents/petstore'
```

A file name has two parts: the kind of document, and the generator that it
belongs to. A file with no generator in its name is used by more than one
generator.

A new file needs an entry in `exports` of `test-support/deno.json`.

## Operation documents

| File | Exports | Used by | Contents |
| --- | --- | --- | --- |
| `petstore.ts` | `petstore` | gen-csharp-http, gen-go-http, gen-httpx-pydantic, gen-php-guzzle, gen-ruby-faraday, gen-scala-sttp, gen-swift-urlsession | A small pet store |
| `petstore.java-http.ts` | `petstore` | gen-java-http | `petstore.ts` with a description on two parameters |
| `petstore.rust-reqwest.ts` | `petstore` | gen-rust-reqwest | `petstore.ts` with a description on one parameter |
| `petstore.erlang-httpc.ts` | `petstore` | gen-erlang-httpc | A larger pet store |
| `edge.ts` | `edge` | gen-java-http, gen-ruby-faraday | Differs from `edge.go-http.ts` in 11 lines |
| `edge.go-http.ts` | `edge` | gen-go-http | Names and media types that a plain document does not have |
| `edge.scala-sttp.ts` | `edge` | gen-scala-sttp | `edge.go-http.ts` with another tag name |
| `edge.httpx-pydantic.ts` | `edge` | gen-httpx-pydantic | Differs from `edge.go-http.ts` in 11 lines |
| `edge.csharp-http.ts` | `edge` | gen-csharp-http | Differs from `edge.go-http.ts` in 25 lines |
| `edge.rust-reqwest.ts` | `edge`, `names` | gen-rust-reqwest | Differs from `edge.go-http.ts` in 59 lines. `names` has models with the names of the hand-written client |
| `edge.swift-urlsession.ts` | `edge` | gen-swift-urlsession | Its own document |
| `edge.php-guzzle.ts` | `edge` | gen-php-guzzle | Its own document. `wire.php` calls its SDK against a fake server |
| `wire.csharp-http.ts` | `wire` | gen-csharp-http | The form of each value in a request |
| `wire.go-http.ts` | `wire` | gen-go-http | Values whose text in a request is not the Go text |
| `wire.java-http.ts` | `wire` | gen-java-http | Values whose text in a request is not the Java text |
| `wire.ruby-faraday.ts` | `wire` | gen-ruby-faraday | Values whose text in a request is not the Ruby text |
| `wire.rust-reqwest.ts` | `wire` | gen-rust-reqwest | Values whose form in a request is not plain |
| `wire.scala-sttp.ts` | `wire` | gen-scala-sttp | Values whose text in a request is not the Scala text |
| `enums.httpx-pydantic.ts` | `enums` | gen-httpx-pydantic | A boolean enum and an integer enum in each place of an operation |
| `names.httpx-pydantic.ts` | `names` | gen-httpx-pydantic | A Python name that is the name of something else in a request |
| `responses.httpx-pydantic.ts` | `responses` | gen-httpx-pydantic | Each way to give a success response |
| `fixture.hono.ts` | `edgeDocument`, `honoDocument` | gen-hono | One of each thing that a route can declare, and what a route must read with care |
| `kitchenSink.md-docs.ts` | `kitchenSinkDocument` | gen-md-docs | Each shape and feature that the generator renders |

## Model documents

Most `fixtures.*.ts` files start with `fixture`, a document with each kind
of schema that a plain API has. These documents are close to each other and
are not the same. They are on their way out: a test of a plain part of
OpenAPI runs on Cake Shop Main (`cakeShopMainDocument` of
`@skmtc/test-support`), and a test of a part that Main does not have runs
on one pattern of Cake Shop Names (`toModelPatternDocument`).
`fixtures.go-json.ts` and `fixtures.pydantic.ts` have no `fixture` now. The
other exports of a file
stay: they have what only that generator must handle.

| File | Exports | Used by |
| --- | --- | --- |
| `fixtures.go-json.ts` | `edgeFixture`, `namesFixture` | gen-go-json |
| `fixtures.pydantic.ts` | `edgeFixture` | gen-pydantic |
| `fixtures.ruby-data.ts` | `fixture`, `edgeFixture`, `namesFixture`, `clashFixture` | gen-ruby-data |
| `fixtures.scala-circe.ts` | `fixture`, `edgeFixture`, `namesFixture`, `inlineFixture` | gen-scala-circe |
| `fixtures.erlang-json.ts` | `fixture`, `edgeFixture` | gen-erlang-json |
| `fixtures.java-jackson.ts` | `fixture`, `edgeFixture`, `namesFixture`, `textFixture`, `clashFixture`, `unionFixture` | gen-java-jackson |
| `fixtures.rust-serde.ts` | `fixture`, `edgeFixture`, `namesFixture` | gen-rust-serde |
| `fixtures.swift-codable.ts` | `fixture`, `edgeFixture`, `namesFixture` | gen-swift-codable |
| `fixtures.csharp-stj.ts` | `fixture`, `edgeFixture`, `kindsFixture` | gen-csharp-stj |
| `fixtures.php-dto.ts` | `fixture`, `namesFixture`, `formsFixture` | gen-php-dto |
| `fixtures.typeddict.ts` | `fixture`, `intersectionFixture` | gen-typeddict |
| `fixture.arktype.ts` | `documentObject` | gen-arktype |
| `names.pydantic.ts` | `names` | gen-pydantic |
| `clash.ruby-faraday.ts` | `clash` | gen-ruby-faraday |
| `orders.kotlin-jackson.json` | (JSON) | gen-kotlin-jackson |

## Documents in other places

- `test-support/mod.ts` exports the documents that the TypeScript model
  generators share (`modelDocument`, `unionDocument`, `cycleDocument` and
  others). The comment on each one says what it contains.
- `test-support/coverage.openapi.json` is the fixture of the scorecard.
- A test file can declare a small document for one test. Those stay in the
  test file.
