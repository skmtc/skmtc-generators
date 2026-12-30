# @skmtc/gen-swift-codable

A Swift type for each schema of an OpenAPI document. `Codable` of the standard
library reads and writes each type. The output needs Foundation and the three
files of `base-files/`, and targets Swift 5.9 or later.

```swift
/// An order.
public struct Order: Codable, Hashable, Sendable {
    /// The id of the order.
    public var id: String
    public var status: OrderStatus
    public var items: [OrderItem]
    public var shippingAddress: Address?
    public var placedAt: Date?

    public init(
        id: String,
        status: OrderStatus,
        items: [OrderItem],
        shippingAddress: Address? = nil,
        placedAt: Date? = nil
    ) {
        self.id = id
        self.status = status
        self.items = items
        self.shippingAddress = shippingAddress
        self.placedAt = placedAt
    }

    enum CodingKeys: String, CodingKey {
        case id
        case status
        case items
        case shippingAddress = "shipping_address"
        case placedAt
    }
}
```

Its style follows the Swift API Design Guidelines:

- Each model is a struct with value semantics.
- Names are in camel case.
- A value that can be absent is an optional.
- Each declaration is `public` and has an initializer in the source. Thus the
  models can be a module of their own.

## What it writes

| Schema                                                 | Swift                                                                                                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                              | `public struct Order: Codable, Hashable, Sendable { … }`                                                                                     |
| A property                                             | A `var`, a parameter of the initializer, and a case of `CodingKeys` with the key on the wire                                                 |
| A string with an `enum`                                | `public enum OrderStatus: String, Codable, Hashable, Sendable, CaseIterable`, with a case for each value (`case inProgress = "in_progress"`) |
| A string, a number, an integer, a boolean              | `String`, `Double`, `Int`, `Bool`. The formats `float`, `int32` and `int64` give `Float`, `Int32` and `Int64`                                |
| A string with the format `date-time`                   | `Date`                                                                                                                                       |
| A string with the format `byte`                        | `Data`                                                                                                                                       |
| An array                                               | `[Pet]`                                                                                                                                      |
| An object with `additionalProperties` only             | `[String: T]`                                                                                                                                |
| An object with no properties, a schema with no type    | `[String: JSONValue]`, `JSONValue`                                                                                                           |
| A `oneOf` or an `anyOf` that its discriminator decides | `public enum Pet: Codable, Hashable, Sendable`, with a case for each member (`case cat(Cat)`)                                                |
| Any other `oneOf` or `anyOf`                           | `JSONValue`                                                                                                                                  |
| A `$ref`                                               | The name of the model                                                                                                                        |
| A `description`                                        | A documentation comment (`///`) above the declaration or the property                                                                        |
| A property with `deprecated`                           | The line `- Important: Deprecated in the API document.` in the comment of the property. It gets no attribute: the initializer sets each property, and an attribute gives a warning there |

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: `T` is `JSONValue`.

Each model is in a file with its name (`Order.generated.swift`). The files of a
module read each other's types with no import.

### A value that can be absent

A property that can be absent, or that can be `null`, is an optional:
`notes: String?`. `Codable` reads a key that is absent and a key that is `null`
as `nil`. It writes no key for a `nil` value. A property that can be absent has
the default `nil` in the initializer.

A required property that can be `null` must have its key on the wire. A struct
with such a property thus has its own `encode(to:)`. It writes `null` for a
`nil` value of a required property, and no key for a `nil` value of another
property:

```swift
public func encode(to encoder: any Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    try container.encode(line2, forKey: .line2)
    try container.encodeIfPresent(note, forKey: .note)
}
```

### A struct, an enum, or a type alias

An object with properties is a struct. A string with an `enum` is an enum, and
so is a union that its discriminator decides. Every other schema is a type
alias, a second name of the Swift type: `typealias Tags = [String]`,
`typealias Timestamp = Date`.

### An inline object and an inline enum

Swift has no struct and no enum that a property can write in place of its type.
The parser makes each inline object, union and enum of two values or more a
component. Its name comes from its place in the document. Thus each one is a
model in a file of its own:

| Inline schema                                    | Component                    | Swift type                   |
| ------------------------------------------------ | ---------------------------- | ---------------------------- |
| The object of the property `gift` of `Order`     | `Order_properties_gift`      | `OrderPropertiesGift`        |
| The enum of the property `channel` of `Order`    | `Order_properties_channel`   | `OrderPropertiesChannel`     |
| The object of the items of `Pets`                | `Pets_items`                 | `PetsItems`                  |
| The map of the property `scores` of `Holder`     | `Holder_properties_scores`   | `HolderPropertiesScores`     |

```swift
public struct Order: Codable, Hashable, Sendable {
    public var gift: OrderPropertiesGift?
    public var channel: OrderPropertiesChannel?

    public init(…) { … }

    enum CodingKeys: String, CodingKey { … }
}
```

An enum of one value stays in place. The struct declares it inside itself,
with the name of the property:

```swift
public struct Cat: Codable, Hashable, Sendable {
    public var kind: Kind

    public init(…) { … }

    public enum Kind: String, Codable, Hashable, Sendable, CaseIterable {
        case cat
    }

    enum CodingKeys: String, CodingKey { … }
}
```

Code outside the struct reads the type as `Cat.Kind`. The items of an array add
`Item` to the name, and the values of a dictionary add `Value`. A type alias has
no braces, so it declares such an enum in its file, with the name of the alias
first.

### A union

The parser says if the discriminator alone decides the member of a value. It
does when each member is an object that needs the discriminator property, and
allows only its own strings for it:

```yaml
Pet:
  oneOf:
    - $ref: '#/components/schemas/Cat' # kind: { type: string, enum: [cat] }
    - $ref: '#/components/schemas/Dog' # kind: { type: string, enum: [dog] }
  discriminator: { propertyName: kind }
```

Such a union is an enum with a case for each member:

```swift
public enum Pet: Codable, Hashable, Sendable {
    case cat(Cat)
    case dog(Dog)

    public init(from decoder: any Decoder) throws { … }

    public func encode(to encoder: any Encoder) throws { … }
}
```

The enum is on the wire what its member is: it adds no key. `init(from:)` tries
each member in the order of the document. Only one member reads a value, because
each member refuses the discriminator strings of the others. A value that no
member reads throws a `DecodingError`. A case has the name of the model of its
member. The parser makes an inline object of a union a component, such as
`Shape_oneOf_1`. Its case is `case shapeOneOf1(ShapeOneOf1)`. The number is the
place in the document, from 0, and a `null` member counts. The component is
`Shape_oneOf_merged_1` when a keyword next to the `oneOf` changes the member,
such as `required`, or when the member is an inline `allOf` that the parser
merges.

Every other union is `JSONValue`: see "Limits".

### A model that holds itself

A Swift struct cannot hold itself. A property that holds a model of its own
cycle holds it through `Indirect`. That type of `base-files/` stores its value
outside the struct:

```swift
public struct Category: Codable, Hashable, Sendable {
    public var name: String
    public var parent: Indirect<Category>?
    public var children: [Category]?
}
```

An `Indirect` reads the members of its value as its own
(`category.parent?.name`), and its JSON is the JSON of its value. An array and a
dictionary store their values outside the struct themselves, so `children` needs
none.

### Names

A type is in upper camel case and a property is in lower camel case:
`shipping_address` is `shippingAddress`, and `api-key` is `apiKey`. A property
that is a keyword of Swift is in backticks (`` `class` ``). These names change:

| Name                                                                                                  | Becomes      | Why                                                |
| ----------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------- |
| A model named as Swift or Foundation names a type (`Error`, `Data`, `Date`), `Indirect`, `CodingKeys` | `ErrorModel` | The model would hide that type in the whole module |
| A model named `Type`, `Protocol`, `Any` or `Self`                                                     | `Type_`      | No Swift type can have the name                    |
| A property named `self` or `hashValue`                                                                | `self_`      | Swift reads the name as something else             |
| The second of two properties that give one name (`user-id`, `user_id`)                                | `userId2`    | A struct cannot have two properties of one name    |

Each word of a name has one capital, so a model named `JSONValue` or `APIClient`
becomes `JsonValue` or `ApiClient`. Thus it does not meet the type of that name
in `base-files/`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`Sources/Orders/Cake.generated.swift`:

```swift
// Generated by Skmtc. Do not edit.

import Foundation

/// A cake that the shop sells.
public struct Cake: Codable, Hashable, Sendable {
    public var id: String?
    public var name: String
    /// The stock number of the cake.
    public var sku: String?
    public var flavor: Flavor
    public var price: Money
    public var layers: Int
    public var vegan: Bool?
    public var rating: Float?
    public var tags: [String]?
    public var decoration: Decoration?
    public var nutrition: CakePropertiesNutrition?
    /// Notes for the bakers. The shop does not send them back.
    public var recipeNotes: String?
    /// Use `tags`.
    ///
    /// - Important: Deprecated in the API document.
    public var shape: String?
    public var retiredAt: Date?
    public var createdAt: Date?

    public init(
        id: String? = nil,
        name: String,
        sku: String? = nil,
        flavor: Flavor,
        price: Money,
        layers: Int,
        vegan: Bool? = nil,
        rating: Float? = nil,
        tags: [String]? = nil,
        decoration: Decoration? = nil,
        nutrition: CakePropertiesNutrition? = nil,
        recipeNotes: String? = nil,
        shape: String? = nil,
        retiredAt: Date? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.name = name
        self.sku = sku
        self.flavor = flavor
        self.price = price
        self.layers = layers
        self.vegan = vegan
        self.rating = rating
        self.tags = tags
        self.decoration = decoration
        self.nutrition = nutrition
        self.recipeNotes = recipeNotes
        self.shape = shape
        self.retiredAt = retiredAt
        self.createdAt = createdAt
    }

    enum CodingKeys: String, CodingKey {
        case id
        case name
        case sku
        case flavor
        case price
        case layers
        case vegan
        case rating
        case tags
        case decoration
        case nutrition
        case recipeNotes
        case shape
        case retiredAt
        case createdAt
    }
}
```

`Sources/Orders/Order.generated.swift`:

```swift
// Generated by Skmtc. Do not edit.

import Foundation

/// An order that the shop took.
public struct Order: Codable, Hashable, Sendable {
    public var id: String?
    public var customer: Customer
    public var items: [OrderItem]
    public var status: OrderStatus
    public var priority: Priority?
    public var total: Money
    public var delivery: OrderPropertiesDelivery
    public var giftWrap: Bool?
    public var notes: String?
    public var placedAt: Date

    public init(
        id: String? = nil,
        customer: Customer,
        items: [OrderItem],
        status: OrderStatus,
        priority: Priority? = nil,
        total: Money,
        delivery: OrderPropertiesDelivery,
        giftWrap: Bool? = nil,
        notes: String? = nil,
        placedAt: Date
    ) {
        self.id = id
        self.customer = customer
        self.items = items
        self.status = status
        self.priority = priority
        self.total = total
        self.delivery = delivery
        self.giftWrap = giftWrap
        self.notes = notes
        self.placedAt = placedAt
    }

    enum CodingKeys: String, CodingKey {
        case id
        case customer
        case items
        case status
        case priority
        case total
        case delivery
        case giftWrap
        case notes
        case placedAt
    }
}
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-swift-codable/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-swift-codable)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at a folder of your Swift module, such as
   `./Sources/PetStore/Models`.
2. Copy the three files of `base-files/` into the module: `JSONValue.swift`,
   `JSONCoding.swift` and `Indirect.swift`. They do not change with the
   document, so the generator does not write them.
3. Read and write the models with the coders of `JSONCoding`. They read and
   write a `Date` as RFC 3339 text, which is the form of a `date-time`:

   ```swift
   let order = try JSONCoding.decoder().decode(Order.self, from: data)
   let data = try JSONCoding.encoder().encode(order)
   ```

No formatter runs. To format the output, set `settings.formatter` in
`skmtc.config.json` to the command of your formatter, such as
`swift-format format --in-place`.

`JSONCoding.swift` needs macOS 12, iOS 15, tvOS 15 or watchOS 8, or later: it
calls `Date.ISO8601FormatStyle`. Set these platforms in your `Package.swift`.

## Limits

- A union is an enum only when its discriminator decides the member: see "A
  union". Every other `oneOf` or `anyOf` is `JSONValue`, the JSON as the API
  sent it. A union with no discriminator is one of these. So is a union with a
  member that allows any string for the discriminator.
  - `Codable` cannot tell which member such a value is. It reads an object into
    the first struct that has its required keys.
  - Read the value into the member you expect with `try pet.decode(Cat.self)`.
  - Write a member with `try JSONValue(encoding: cat)`.
- The enum of a union tries each member. Its error does not say why the member
  of the value did not read it.
- An enum has the values of the document only. `Codable` refuses a value that
  has no case. Thus a value that the API adds later fails the read of the model.
- An enum that has a value two times gets one case for it. Swift refuses two
  cases of one raw value. The parser does not report the second value.
- Only an enum of strings is an enum. An integer or a number with an `enum` is
  `Int` or `Double`. The type does not hold the list of values.
- The formats `date`, `uuid` and `uri` are a `String`. Foundation reads a `Date`
  in one format for each decoder. It refuses a `URL` or a `UUID` that is not
  well formed.
- The encoder writes a fraction of a second as three digits. A `date-time` with
  more digits loses the others.
- An object with properties and `additionalProperties` is a struct of its
  declared properties only. `Codable` does not read a key that the struct has no
  property for, and does not write it. Thus the struct loses the other keys of a
  value.
- An `allOf` that keeps a `$ref` fails the run. The message names the setting
  that makes the parser merge it (`settings.parse.intersections`).
- Each reference inside a cycle that a property holds is an `Indirect`. This is
  also true where another model of the cycle already breaks it:
  `team: Indirect<Team>?` beside `members: [Employee]`.
- A component can be an array or a dictionary of itself
  (`Tree: { type: array, items: { $ref: Tree } }`). It gives a type alias that
  refers to itself, which Swift refuses. Clone the generator and give that model
  a struct of its own.
- Inside a struct, a nested type hides a model of the same name. Example: a
  `Cat` has a property `kind` with an enum of one value, and a property that is
  a `$ref` to a component `Kind`. Both properties then have the type
  `Cat.Kind`. Move the enum to `components.schemas` under a name of its own, in
  the document or with an overlay.
- Every top-level type is in one module, so each name must be different in the
  whole module. The clashes in the table below remain. For each, give one of the
  two another name in the document or with an overlay. You can also change the
  name in a clone of the generator (`src/base.ts`).

  | Clash                                               | Example                                                                    | What happens                                                                                                  |
  | --------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
  | The suffix `Model` and a component                  | `Error` beside `ErrorModel`                                                | The second model gets a number, `ErrorModel2`, and is in the file of the first (`ErrorModel.generated.swift`) |
  | Two components that differ in case or in signs only | `user_group` beside `UserGroup`                                            | The second model gets a number, `UserGroup2`, and is in the file of the first (`UserGroup.generated.swift`)   |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-swift-codable` copies the source into your
project. The names are in `src/base.ts`. The Swift type of each schema type is
one class behind the router in `src/SwiftCodable.ts`.

An object with properties, a string with an `enum` and a union that its
discriminator decides each declare a type. They declare it in the scope that the
router passes down. The scope is the model itself, a type inside a struct or an
enum, or a type in the file of an alias.

A generator that writes the type of a schema in a declaration of its own uses
`SwiftCodableType`. `@skmtc/gen-swift-urlsession` uses it for each parameter,
body and result of a method.

The style of the output follows a hand-written SDK,
[MacPaw/OpenAI](https://github.com/MacPaw/OpenAI). The skill `skmtc-lang-swift`
lists its conventions, and where this generator differs from them.
