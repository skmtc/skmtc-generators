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

Its style follows hand-written circe code. The reference is
`softwaremill/sttp-ai`. A model is a final case class with its codecs in
its companion. Names are in camel case. A value that can be absent is an
`Option`. The comment has a `@param` line for each field with a
description.

## What it writes

| Schema | Scala |
|---|---|
| An object with properties | `final case class Order( … )`, and a companion with an `Encoder` and a `Decoder` |
| A property | A field. A property that can be absent is an `Option` with the default `None`. The fields with no default come first |
| A required property with an inline `enum` of one value | A field with that value as its default: `kind: Cat.Kind = Cat.Kind.Cat` |
| An object with properties and `additionalProperties` | A case class with a last field `additionalProperties: Map[String, T] = Map.empty` |
| A string with an `enum` | `enum OrderStatus(val value: String)`, with a case for each value (`OrderStatus.Pending`) and its codecs |
| An inline object, an inline union, an inline string with an `enum` of two values or more | A model in a file of its own. The parser makes it a component, with a name from its place: `OrderPropertiesGift` |
| An inline string with an `enum` of one value | An enum in the companion of the class that has the property: `Cat.Kind` |
| A string, a number, an integer, a boolean | `String`, `Double`, `Long`, `Boolean`. The formats `float` and `int32` give `Float` and `Int` |
| A string with the format `date-time`, `date` or `uuid` | `OffsetDateTime`, `LocalDate`, `UUID` |
| An array | `List[Pet]` |
| An object with `additionalProperties` only | `Map[String, T]` |
| An object with no properties, a schema with no type | `Map[String, Json]`, `Json` |
| A `oneOf` or an `anyOf` with a `discriminator` | `enum Pet`, with a case for each member (`Pet.Cat(value)`) and its codecs |
| Any other `oneOf` or `anyOf` | `Json` |
| A `$ref` | The name of the model |

Each model is in a file of its own (`Order.generated.scala`), and every
file is in one folder. The files of one folder are one package, so a
model refers to another one with no import.

### The codecs are written out

The encoder and the decoder of a case class are code. The compiler
derives none of them. The reference guide asks for
`derives ConfiguredCodec`. The written form has these reasons:

- The key on the wire differs from the name of the field where it must,
  with no `Configuration` import. The key `ship_to` is the field
  `shipTo`, and the key `type` is the field `` `type` ``.
- The codec decides between `null` and an absent key itself, with no
  change to the printer of the project.
- The codec holds the keys of `additionalProperties` beside the declared
  fields.

### The order of the fields

The fields that a caller must give come first, in the order of the
document. The fields with a default come after them, also in the order
of the document. A caller can then write `Order("o1", status, items)`.

A required property with an inline `enum` of one value has that value as
its default, so a caller leaves it out: `Cat()` for
`kind: Cat.Kind = Cat.Kind.Cat`. The encoder writes the field as it
writes any required field.

### A value that can be absent

Scala types have no `null`. A field that can be absent, or that can be
`null`, is an `Option`, and `None` is the absent value:

```scala
notes: Option[String] = None
```

The decoder reads an absent key and a `null` as `None`. The encoder
writes by what the document says:

- For an optional field, the encoder writes no key when the field is
  `None`.
- For a required field that can be `null`, the encoder writes the key
  each time, and `None` is `null`. The field has no default.

The class has no required field for a `readOnly` or a `writeOnly`
property: one class serves the request and the response.

### A map beside the properties

An object can have properties and `additionalProperties` (a schema, or
`true`). Its case class has a last field with the other keys:

```scala
final case class OrderItem(
  sku: String,
  quantity: Long,
  additionalProperties: Map[String, Long] = Map.empty
)
```

The decoder reads each key with no property into the map. The encoder
writes each entry of the map after the declared fields. Thus
`{"sku":"a","quantity":2,"extra":5}` keeps `extra` from the API to the
next request. `additionalProperties: true` and `additionalProperties: {}`
mean the same, and both give `Map[String, Json]`.
With no `additionalProperties`, or with `false`, the class has no such
field, and the decoder ignores a key with no property.

### A case class, an enum, or a type alias

An object with properties is a case class, and a string with values is an
enum. A union with a `discriminator` is an enum too (see below). Every
other schema is a type alias, a second name of the Scala type:
`type Tags = List[String]`, `type Timestamp = OffsetDateTime`. An alias
has the codecs of its type.

An enum has a fixed set of cases. The decoder fails for a value that the
enum does not have, and the message names the value.

### A union with a discriminator

A `oneOf` or an `anyOf` with a `discriminator` is an enum with one case
for each member. A case holds the model of its member:

```scala
enum Pet:
  case Cat(value: orders.Cat)
  case Dog(value: orders.Dog)

object Pet:
  given Encoder[Pet] = Encoder.instance:
    case Cat(value) => value.asJson
    case Dog(value) => value.asJson

  given Decoder[Pet] = Decoder.instance: cursor =>
    cursor.get[String]("kind").flatMap:
      case "cat" => cursor.as[orders.Cat].map(Cat(_))
      case "dog" => cursor.as[orders.Dog].map(Dog(_))
      case other => Left(DecodingFailure(s"Unknown Pet: $other", cursor.history))
```

The decoder reads the discriminator first, and then the member with that
value. It never reads a value as the wrong member. A caller writes
`Pet.Cat(cat)`, and the compiler checks that a `match` has each case.

The union must meet these conditions:

- Each member is a `$ref`.
- Each member requires the property of the discriminator.
- That property has an `enum` in each member, and no two members share a
  value.

The values come from the `enum` of each member, and not from
`discriminator.mapping`. The encoder of the member then writes the same
value that the decoder reads. A union that does not meet the conditions
is `Json`.

Inside the enum, the name `Cat` is the case. Thus the type of the value
has the package before it: `orders.Cat`.

### An inline object, union or enum

The parser of Skmtc makes each inline object and union a component. It
does the same for each inline string with an `enum` of two values or
more. The place of the schema gives the name of the component. The
property `gift` of `Order` is the model `OrderPropertiesGift`. The body
of `POST /users` is `CreateApiUsersBody`. Each such model is in a file of
its own, as a model of the document is:

```scala
final case class Order(
  id: String,
  gift: Option[OrderPropertiesGift] = None,
  status: Option[OrderPropertiesStatus] = None
)
```

An inline string with an `enum` of one value stays in its place. Scala
has no type of one string that a field can write in place, so the
companion of the class with the property declares an enum. The enum has
the name of the property:

```scala
final case class Cat(
  kind: Cat.Kind = Cat.Kind.Cat
)

object Cat:
  given Encoder.AsObject[Cat] = …

  given Decoder[Cat] = …

  enum Kind(val value: String):
    case Cat extends Kind("cat")

  object Kind:
    …
```

No component can have the name `Cat.Kind`, so this enum never clashes
with a component, and two classes can each have a `Kind`. The items of
an inline list get the name of the property with `Item`
(`Order.LinesItem`). The values of an inline map get it with `Value`.

A type alias has no companion. The file of the alias declares the enum.
For a component that is an array of such enums, the enum has the name of
the component and `Item`: `type Modes = List[ModesItem]`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`orders/Cake.generated.scala`:

```scala
// Generated by Skmtc. Do not edit.

package orders

import io.circe.{Decoder, Encoder, JsonObject}
import io.circe.syntax.*
import java.time.OffsetDateTime
import java.util.UUID

/** A cake that the shop sells.
  *
  * @param sku
  *   The stock number of the cake.
  * @param recipeNotes
  *   Notes for the bakers. The shop does not send them back.
  * @param shape
  *   Use `tags`.
  */
final case class Cake(
  name: String,
  flavor: Flavor,
  price: Money,
  layers: Long,
  id: Option[UUID] = None,
  sku: Option[String] = None,
  vegan: Option[Boolean] = None,
  rating: Option[Float] = None,
  tags: Option[List[String]] = None,
  decoration: Option[Decoration] = None,
  nutrition: Option[CakePropertiesNutrition] = None,
  recipeNotes: Option[String] = None,
  shape: Option[String] = None,
  retiredAt: Option[OffsetDateTime] = None,
  createdAt: Option[OffsetDateTime] = None
)

object Cake:
  given Encoder.AsObject[Cake] = Encoder.AsObject.instance: value =>
    JsonObject.fromIterable(
      List(
        Some("name" -> value.name.asJson),
        Some("flavor" -> value.flavor.asJson),
        Some("price" -> value.price.asJson),
        Some("layers" -> value.layers.asJson),
        value.id.map(item => "id" -> item.asJson),
        value.sku.map(item => "sku" -> item.asJson),
        value.vegan.map(item => "vegan" -> item.asJson),
        value.rating.map(item => "rating" -> item.asJson),
        value.tags.map(item => "tags" -> item.asJson),
        value.decoration.map(item => "decoration" -> item.asJson),
        value.nutrition.map(item => "nutrition" -> item.asJson),
        value.recipeNotes.map(item => "recipeNotes" -> item.asJson),
        value.shape.map(item => "shape" -> item.asJson),
        value.retiredAt.map(item => "retiredAt" -> item.asJson),
        value.createdAt.map(item => "createdAt" -> item.asJson)
      ).flatten
    )

  given Decoder[Cake] = Decoder.instance: cursor =>
    for
      name <- cursor.get[String]("name")
      flavor <- cursor.get[Flavor]("flavor")
      price <- cursor.get[Money]("price")
      layers <- cursor.get[Long]("layers")
      id <- cursor.get[Option[UUID]]("id")
      sku <- cursor.get[Option[String]]("sku")
      vegan <- cursor.get[Option[Boolean]]("vegan")
      rating <- cursor.get[Option[Float]]("rating")
      tags <- cursor.get[Option[List[String]]]("tags")
      decoration <- cursor.get[Option[Decoration]]("decoration")
      nutrition <- cursor.get[Option[CakePropertiesNutrition]]("nutrition")
      recipeNotes <- cursor.get[Option[String]]("recipeNotes")
      shape <- cursor.get[Option[String]]("shape")
      retiredAt <- cursor.get[Option[OffsetDateTime]]("retiredAt")
      createdAt <- cursor.get[Option[OffsetDateTime]]("createdAt")
    yield Cake(name, flavor, price, layers, id, sku, vegan, rating, tags, decoration, nutrition, recipeNotes, shape, retiredAt, createdAt)
```

`orders/Order.generated.scala`:

```scala
// Generated by Skmtc. Do not edit.

package orders

import io.circe.{Decoder, Encoder, JsonObject}
import io.circe.syntax.*
import java.time.OffsetDateTime
import java.util.UUID

/** An order that the shop took. */
final case class Order(
  customer: Customer,
  items: List[OrderItem],
  status: OrderStatus,
  total: Money,
  delivery: OrderPropertiesDelivery,
  placedAt: OffsetDateTime,
  id: Option[UUID] = None,
  priority: Option[Priority] = None,
  giftWrap: Option[Boolean] = None,
  notes: Option[String] = None
)

object Order:
  given Encoder.AsObject[Order] = Encoder.AsObject.instance: value =>
    JsonObject.fromIterable(
      List(
        Some("customer" -> value.customer.asJson),
        Some("items" -> value.items.asJson),
        Some("status" -> value.status.asJson),
        Some("total" -> value.total.asJson),
        Some("delivery" -> value.delivery.asJson),
        Some("placedAt" -> value.placedAt.asJson),
        value.id.map(item => "id" -> item.asJson),
        value.priority.map(item => "priority" -> item.asJson),
        value.giftWrap.map(item => "giftWrap" -> item.asJson),
        value.notes.map(item => "notes" -> item.asJson)
      ).flatten
    )

  given Decoder[Order] = Decoder.instance: cursor =>
    for
      customer <- cursor.get[Customer]("customer")
      items <- cursor.get[List[OrderItem]]("items")
      status <- cursor.get[OrderStatus]("status")
      total <- cursor.get[Money]("total")
      delivery <- cursor.get[OrderPropertiesDelivery]("delivery")
      placedAt <- cursor.get[OffsetDateTime]("placedAt")
      id <- cursor.get[Option[UUID]]("id")
      priority <- cursor.get[Option[Priority]]("priority")
      giftWrap <- cursor.get[Option[Boolean]]("giftWrap")
      notes <- cursor.get[Option[String]]("notes")
    yield Order(customer, items, status, total, delivery, placedAt, id, priority, giftWrap, notes)
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-scala-circe/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-scala-circe)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Add circe to your build: `"io.circe" %% "circe-core" % "0.14.17"` in
   sbt, or `//> using dep io.circe::circe-core:0.14.17` for Scala CLI.
2. Point `basePath` at the folder of your package. The package starts
   below the folder named `scala`: `./src/main/scala/com/acme/petstore`
   gives `package com.acme.petstore`. With no such folder, the package
   has the name of the last folder: `./petstore` gives `package petstore`.
3. Skmtc has no formatter for Scala. To format the output, run your
   formatter on it after `skmtc generate`, for example `scalafmt`. The
   generator does not wrap a long line.

## Limits

- A `oneOf` or an `anyOf` with no `discriminator` is `Json`: the JSON as
  the API sent it. So is a union with a `discriminator` that does not
  meet the conditions of "A union with a discriminator". Read the value
  into the member you expect with `json.as[Cat]`. A decoder that tries
  each member in turn can read a value as the wrong member.
- A union with a `discriminator` is `Json` when a member has no `enum`
  on the discriminator property. Many documents have this form: they
  give the values in `discriminator.mapping` only. Core's
  `OasUnion.isDiscriminable()` does not read `mapping`, so the union does
  not meet the conditions. Add an `enum` of one value to the property in
  each member, in the document or with an overlay.
- The class does not keep the `default` of a property. An optional
  property is an `Option` with the default `None`, also when its schema
  has a `default`. An absent key then reads as `None`, and not as the
  value of the `default`. Use `getOrElse` where your code reads the
  value. A clone of the generator can also give the field its default
  (`src/ScalaCirceClass.ts`).
- The files must be in a package for a union with a discriminator. A
  `basePath` whose last folder is `scala` gives no package. A case of
  the union then cannot name its model, and the compiler says
  `type Cat is not a member of <root>`. Add a folder to `basePath`.
- An integer with no format is a `Long`: an `Int` fails to decode an id
  above 2,147,483,647. The reference guide gives `Int` here, and `Long`
  only for `format: int64`.
- A property that is a `$ref` to an enum of one value has no default.
  Only an inline `enum` gives one.
- An enum of integers is a `Long`.
- An enum has a fixed set of cases. The decoder fails for a value that
  the API adds later, and the message names the value. This is so for a
  union too.
- An `OffsetDateTime` needs an offset. A date and time with none
  (`2024-01-01T10:00:00`) fails to decode.
- An `allOf` that keeps a `$ref` fails the run. The message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- An object with more than 254 properties gives a case class that the
  compiler refuses. The JVM has that limit for the parameters of a
  constructor.
- A component can be an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`). It gives a type
  alias that refers to itself, which Scala refuses.
- Every type is in one package, so each name must be different in the
  whole package. These rules keep most names apart:
  - The generated files use some Scala and circe types (`Option`,
    `Either`, `List`, `Json`, `Decoder`). A model with the name of one
    gets the suffix `Model`: `OptionModel`.
  - An SDK of `@skmtc/gen-scala-sttp` has these types in the package:
    `Client`, `ApiError`, `ApiRequest`, `Services`, `Request` and
    `Method`. A model with the name of one gets the suffix too.
  - Two components that get one name are two models. The second one gets
    a number (`OptionModel2`), in the file of the first one.
  - Two inline enums of one value in one class that get one name get a
    number too (`Cat.Kind`, `Cat.Kind2`).

  The clashes in the table remain, and the Scala compiler reports each.
  Give one of the two another name in the document or with an overlay.
  You can also change the name in a clone of the generator
  (`src/base.ts`).

  | Clash | Example | What the compiler says |
  |---|---|---|
  | An inline enum of one value in a class and a model that the same class refers to | The property `kind` of `Cat` (an `enum` of one value), and a property of `Cat` that is a `$ref` to `Kind` | `Found: Kind, Required: Cat.Kind`: in the companion, `Kind` is the inline enum |
  | The inline items of a type alias and a component | The component `Modes` (an array of an `enum` of one value) beside a component `ModesItem` | `ModesItem is already defined` |  | Two components whose names differ only in case | `imagedata` and `ImageData` | `Generated class api.ImageData differs only in case from api.Imagedata` |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-scala-circe` copies the source into
your project. The names and the kind of each declaration are in
`src/base.ts`. The Scala type of each schema type is one class behind the
router in `src/ScalaCirce.ts`. The codecs of a case class are in
`src/ScalaCirceClass.ts`, and those of a union with a discriminator in
`src/ScalaCirceTaggedUnion.ts`. `src/ScalaCirceScope.ts` has the scope
that declares an inline enum of one value.
