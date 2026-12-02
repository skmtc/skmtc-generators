# @skmtc/gen-swift-codable

A Swift type for each schema of an OpenAPI document, read and written by
`Codable` of the standard library. The output needs Foundation and the two files
of `base-files/`, and targets Swift 5.9 or later.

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

Its style follows the Swift API Design Guidelines: a struct with value semantics
for each model, names in camel case, an optional for a value that can be absent,
and `public` declarations with an initializer that is written out, so that the
models are a module of their own.

## What it writes

| Schema                                              | Swift                                                                                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                           | `public struct Order: Codable, Hashable, Sendable { … }`                                                                                     |
| A property                                          | A `var`, a parameter of the initializer, and a case of `CodingKeys` with the key on the wire                                                 |
| A string with an `enum`                             | `public enum OrderStatus: String, Codable, Hashable, Sendable, CaseIterable`, with a case for each value (`case inProgress = "in_progress"`) |
| A string, a number, an integer, a boolean           | `String`, `Double`, `Int`, `Bool`. The formats `float`, `int32` and `int64` give `Float`, `Int32` and `Int64`                                |
| A string with the format `date-time`                | `Date`                                                                                                                                       |
| A string with the format `byte`                     | `Data`                                                                                                                                       |
| An array                                            | `[Pet]`                                                                                                                                      |
| An object with `additionalProperties` only          | `[String: T]`                                                                                                                                |
| An object with no properties, a schema with no type | `[String: JSONValue]`, `JSONValue`                                                                                                           |
| A `oneOf` or an `anyOf`                             | `JSONValue`                                                                                                                                  |
| A `$ref`                                            | The name of the model                                                                                                                        |
| A `description`                                     | A documentation comment (`///`) above the declaration or the property                                                                        |

Each model is in a file of its own (`Order.generated.swift`). The files of a
module read each other's types with no import.

### A value that can be absent

A property that can be absent, or that can be `null`, is an optional:
`notes: String?`. `Codable` reads a key that is absent and a key that is `null`
as `nil`, and leaves a `nil` value out of what it writes. A property that can be
absent has the default `nil` in the initializer.

### A struct, an enum, or a type alias

An object with properties is a struct, and a string with an `enum` is an enum.
Every other schema is a type alias, a second name of the Swift type:
`typealias Tags = [String]`, `typealias Timestamp = Date`.

### An inline object and an inline enum

Swift has no struct and no enum that a property can write in place of its type.
An inline object or an inline enum of a property is a type that the struct
declares inside itself, named after the property:

```swift
public struct Order: Codable, Hashable, Sendable {
    public var gift: Gift?
    public var channel: Channel?
    public var lines: [LinesItem]

    public init(…) { … }

    public struct Gift: Codable, Hashable, Sendable { … }

    public enum Channel: String, Codable, Hashable, Sendable, CaseIterable {
        case web
        case store
    }

    public struct LinesItem: Codable, Hashable, Sendable { … }

    enum CodingKeys: String, CodingKey { … }
}
```

Code outside the struct reads the type as `Order.Gift`. A nested type cannot
meet a component: `Order.Gift` and a component `OrderGift` are two types. The
items of an array add `Item` to the name, and the values of a dictionary add
`Value`.

A type alias has no braces. An inline object in a component that is an array or
a dictionary is a struct in the file of the alias, named after the alias:
`typealias Pets = [PetsItem]`.

### A model that holds itself

A Swift struct cannot hold itself. A property that holds a model of its own
cycle holds it through `Indirect`, a type of `base-files/` that stores its value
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

| Name                                                                                                               | Becomes      | Why                                                |
| ------------------------------------------------------------------------------------------------------------------ | ------------ | -------------------------------------------------- |
| A model named as Swift or Foundation names a type (`Error`, `Data`, `Date`), `JSONValue`, `Indirect`, `CodingKeys` | `ErrorModel` | The model would hide that type in the whole module |
| A model named `Type`, `Protocol`, `Any` or `Self`                                                                  | `Type_`      | No Swift type can have the name                    |
| A property named `self` or `hashValue`                                                                             | `self_`      | Swift reads the name as something else             |
| The second of two properties that give one name (`user-id`, `user_id`)                                             | `userId2`    | A struct cannot have two properties of one name    |

## Set up a project

1. Point `basePath` at a folder of your Swift module, such as
   `./Sources/PetStore/Models`.
2. Copy the two files of `base-files/` into the module: `JSONValue.swift` and
   `Indirect.swift`. They are written by hand and do not change with the
   document.
3. Read and write a `Date` as the API does. The models use the date strategy of
   the coder, and most APIs send ISO 8601:

   ```swift
   let decoder = JSONDecoder()
   decoder.dateDecodingStrategy = .iso8601
   ```

No formatter runs. To format the output, set `settings.formatter` in
`skmtc.config.json` to the command of your formatter, such as
`swift-format format --in-place`.

## Limits

- A `oneOf` or an `anyOf` is `JSONValue`: the JSON as the API sent it. `Codable`
  cannot tell which member a value is: it reads an object into the first struct
  that has its required keys, and leaves out the other keys. Read the value into
  the member you expect with `try pet.decode(Cat.self)`, and write one with
  `try JSONValue(encoding: cat)`.
- An enum has the values of the document only. `Codable` refuses a value that
  has no case, so a value that the API adds later fails the read of the model
  that holds it.
- Only an enum of strings is an enum. An integer or a number with an `enum` is
  `Int` or `Double`.
- The formats `date`, `uuid` and `uri` are a `String`. Foundation reads a `Date`
  in one format for each decoder, and refuses a `URL` or a `UUID` that is not
  well formed.
- `JSONValue` holds each number as a `Double`, so an integer above 2^53 in a
  value with no schema loses its last digits.
- A property that is required and can be `null` is written with no key when it
  is `nil`, and not as `null`.
- A struct of an object with `additionalProperties` keeps its declared
  properties only. `Codable` leaves out a key that the struct has no property
  for.
- An `allOf` that keeps a `$ref` fails the run, and the message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- Each reference inside a cycle that a property holds is an `Indirect`, also
  where another model of the cycle already breaks it: `team:
  Indirect<Team>?`
  beside `members: [Employee]`.
- A component that is an array or a dictionary of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) gives a type alias that
  refers to itself, which Swift refuses. Clone the generator and give that model
  a struct of its own.
- Inside a struct, a nested type hides a model of the same name. In an `Order`
  with an inline property `gift` and a property that is a `$ref` to a component
  named `Gift`, both properties have the type `Order.Gift`. Move the inline
  schema to `components.schemas` under a name of its own, in the document or
  with an overlay.
- Every top-level type is in one module, so each name must be different in the
  whole module. These clashes remain. For each, give one of the two another name
  in the document or with an overlay, or change the name in a clone of the
  generator (`src/base.ts`).

  | Clash                                               | Example                                                                    | What happens                                           |
  | --------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------ |
  | The type of an alias's items and a component        | `Pets` that is an array of an inline object, beside a component `PetsItem` | `swiftc` reports `invalid redeclaration of 'PetsItem'` |
  | The suffix `Model` and a component                  | `Error` beside `ErrorModel`                                                | The second model gets a number: `ErrorModel2`          |
  | Two components that differ in case or in signs only | `user_group` beside `UserGroup`                                            | The second model gets a number: `UserGroup2`           |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-swift-codable` copies the source into your
project. The names are in `src/base.ts`. The Swift type of each schema type is
one class behind the router in `src/SwiftCodable.ts`. An object with properties
and a string with an `enum` declare a type in the scope that the router passes
down: the model itself, a type inside a struct, or a type in the file of an
alias.

The style of the output follows a hand-written SDK,
[MacPaw/OpenAI](https://github.com/MacPaw/OpenAI). The skill `skmtc-lang-swift`
lists its conventions, and where this generator differs from them.
