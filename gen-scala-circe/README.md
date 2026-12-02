# @skmtc/gen-scala-circe

A Scala 3 type for each schema of an OpenAPI document, read and written
by [circe](https://circe.github.io/circe/). The output needs `circe-core`
only, and targets Scala 3.3 or later.

```scala
/** An order.
  *
  * @param id
  *   The id of the order.
  */
final case class Order(
  id: String,
  status: OrderStatus,
  items: List[OrderItem],
  shippingAddress: Option[Address] = None,
  notes: Option[String] = None,
  placedAt: Option[OffsetDateTime] = None
)

object Order:
  given Encoder.AsObject[Order] = Encoder.AsObject.instance: value =>
    JsonObject.fromIterable(
      List(
        Some("id" -> value.id.asJson),
        Some("status" -> value.status.asJson),
        Some("items" -> value.items.asJson),
        value.shippingAddress.map(item => "shippingAddress" -> item.asJson),
        value.notes.map(item => "notes" -> item.asJson),
        value.placedAt.map(item => "placedAt" -> item.asJson)
      ).flatten
    )

  given Decoder[Order] = Decoder.instance: cursor =>
    for
      id <- cursor.get[String]("id")
      status <- cursor.get[OrderStatus]("status")
      items <- cursor.get[List[OrderItem]]("items")
      shippingAddress <- cursor.get[Option[Address]]("shippingAddress")
      notes <- cursor.get[Option[String]]("notes")
      placedAt <- cursor.get[Option[OffsetDateTime]]("placedAt")
    yield Order(id, status, items, shippingAddress, notes, placedAt)
```

Its style follows hand-written circe code (the reference is
`softwaremill/sttp-ai`): a final case class with its codecs in its
companion, names in camel case, an `Option` for a value that can be
absent, and a comment with a `@param` line for each field that has a
description.

## What it writes

| Schema | Scala |
|---|---|
| An object with properties | `final case class Order( … )`, and a companion with an `Encoder` and a `Decoder` |
| A property | A field. A property that can be absent is an `Option` with the default `None` |
| A string with an `enum` | `enum OrderStatus(val value: String)`, with a case for each value (`OrderStatus.Pending`) and its codecs |
| An inline object with properties, an inline string with an `enum` | A case class or an enum in the companion of the class that has the property: `Order.Gift`, `Order.Status` |
| A string, a number, an integer, a boolean | `String`, `Double`, `Long`, `Boolean`. The formats `float` and `int32` give `Float` and `Int` |
| A string with the format `date-time`, `date` or `uuid` | `OffsetDateTime`, `LocalDate`, `UUID` |
| An array | `List[Pet]` |
| An object with `additionalProperties` only | `Map[String, T]` |
| An object with no properties, a schema with no type | `Map[String, Json]`, `Json` |
| A `oneOf` or an `anyOf` | `Json` |
| A `$ref` | The name of the model |

Each model is in a file of its own (`Order.generated.scala`), and every
file is in one folder. The files of one folder are one package, so a
model refers to another one with no import.

### The codecs are written out

The encoder and the decoder of a case class are code, and not derived by
the compiler. So the key on the wire differs from the name of the field
where it must: the key `ship_to` is the field `shipTo`, and the key
`type` is the field `` `type` ``. A class has no limit that derivation
adds, and a file compiles fast.

### A value that can be absent

Scala types have no `null`. A field that can be absent, or that can be
`null`, is an `Option`, and `None` is the absent value:

```scala
notes: Option[String] = None
```

The decoder reads an absent key and a `null` as `None`. The encoder
writes by what the document says:

- A field that is not required is left out when it is `None`.
- A required field that can be `null` is always written, and its `None`
  is `null`. It has no default.

A property that is `readOnly` or `writeOnly` is never required: one class
serves the request and the response.

### A case class, an enum, or a type alias

An object with properties is a case class, and a string with values is an
enum. Every other schema is a type alias, a second name of the Scala
type: `type Tags = List[String]`, `type Timestamp = OffsetDateTime`. An
alias has the codecs of its type.

An enum is closed. The decoder fails for a value that the enum does not
have, and the message names the value.

### An inline object and an inline enum

Scala has no class that a field can declare in place and that a caller
can name. The type of an inline property is declared in the companion of
the class that has the property, and has the name of the property:

```scala
final case class Order(
  id: String,
  gift: Option[Order.Gift] = None,
  status: Option[Order.Status] = None
)

object Order:
  given Encoder.AsObject[Order] = …

  given Decoder[Order] = …

  final case class Gift(
    wrap: Boolean
  )

  object Gift:
    …

  enum Status(val value: String):
    case Pending extends Status("pending")
    case Shipped extends Status("shipped")

  object Status:
    …
```

No component can have the name `Order.Gift`, so an inline type never
clashes with a component, and two classes can each have a `Gift`. The
items of an inline list get the name of the property with `Item`
(`Order.LinesItem`), and the values of an inline map get it with
`Value`.

A type alias has no companion. The inline items of a component that is
an array are a class of the same file, with the name of the component
and `Item`: `type Batches = List[BatchesItem]`.

## Set up a project

1. Add circe to your build: `"io.circe" %% "circe-core" % "0.14.14"` in
   sbt, or `//> using dep io.circe::circe-core:0.14.14` for Scala CLI.
2. Point `basePath` at the folder of your package. The package starts
   below the folder named `scala`: `./src/main/scala/com/acme/petstore`
   gives `package com.acme.petstore`. With no such folder, the package
   has the name of the last folder: `./petstore` gives `package petstore`.
3. Set `settings.formatter` to `"scalafmt"` in `skmtc.config.json` if
   your project formats its code. The generator does not wrap a long
   line.

## Limits

- A `oneOf` or an `anyOf` is `Json`: the JSON as the API sent it, also
  when it has a `discriminator`. The generator writes no sealed type for
  a union yet. Read the value into the member you expect with
  `json.as[Cat]`. A decoder that tries each member in turn can read a
  value as the wrong member.
- An integer with no format is a `Long`: an `Int` fails to decode an id
  above 2,147,483,647.
- A case class of an object with `additionalProperties` keeps its
  declared properties only. The decoder leaves out a key that the class
  has no field for.
- An enum of integers is a `Long`.
- An enum is closed: a value that the API adds later fails to decode,
  and the message names the value. This is so for an inline enum too.
- An `OffsetDateTime` needs an offset. A date and time with none
  (`2024-01-01T10:00:00`) fails to decode.
- An `allOf` that keeps a `$ref` fails the run, and the message names
  the setting that makes the parser merge it
  (`settings.parse.intersections`).
- An object with more than 254 properties gives a case class that the
  compiler refuses: the JVM has that limit for the parameters of a
  constructor.
- A component that is an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) gives a type alias
  that refers to itself, which Scala refuses.
- Every type is in one package, so each name must be different in the
  whole package. A model named as the generated files name a type of
  Scala or of circe (`Option`, `Either`, `List`, `Json`, `Decoder`) gets
  the suffix `Model`: `OptionModel`. So does a model named as a type
  that an SDK of `@skmtc/gen-scala-sttp` has in the package: `Client`,
  `ApiError`, `ApiRequest`, `Services`, `Request` and `Method`. Two
  components that get one name are two models, and the second one gets a
  number (`OptionModel2`). Two inline types of one class that get one
  name get a number too (`Order.ShipTo`, `Order.ShipTo2`). These clashes
  remain, and the Scala compiler reports each. Give one of the two
  another name in the document or with an overlay, or change the name in
  a clone of the generator (`src/base.ts`).

  | Clash | Example | What the compiler says |
  |---|---|---|
  | An inline type of a class and a model that the same class refers to | The inline property `address` of `Order`, and a property of `Order` that is a `$ref` to `Address` | `Found: Address, Required: Order.Address`: in the companion, `Address` is the inline type |
  | The inline items of a type alias and a component | The component `Batches` (an array of inline objects) beside a component `BatchesItem` | `BatchesItem is already defined` |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-scala-circe` copies the source into
your project. The names and the kind of each declaration are in
`src/base.ts`. The Scala type of each schema type is one class behind the
router in `src/ScalaCirce.ts`. The codecs of a case class are in
`src/ScalaCirceClass.ts`. Where an inline type is declared is in
`src/ScalaCirceScope.ts`.
