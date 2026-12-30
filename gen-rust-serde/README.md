# @skmtc/gen-rust-serde

A Rust type for each schema of an OpenAPI document, read and written by
[serde](https://serde.rs). The output needs the crates `serde` and
`serde_json`, and targets the 2021 edition of Rust or later.

```rust
/// An order.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Order {
    /// The id of the order.
    pub id: String,
    pub status: OrderStatus,
    pub items: Vec<OrderItem>,
    pub total: f64,
    #[serde(rename = "shippingAddress", skip_serializing_if = "Option::is_none")]
    pub shipping_address: Option<Address>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
}
```

Its style follows hand-written serde code:

- one module for each model;
- names in the case that Rust expects;
- a `rename` only where the name on the wire is another one;
- an `Option` for a value that can be absent.

## What it writes

| Schema | Rust |
|---|---|
| An object with properties | `pub struct Order { … }` |
| A property | A public field in snake case. A key that is not the Rust name has `#[serde(rename = "…")]` |
| A string with an `enum` | `pub enum OrderStatus { … }`, with a variant for each value |
| A string, a number, an integer, a boolean | `String`, `f64`, `i64`, `bool`. The formats `float` and `int32` give `f32` and `i32` |
| An array | `Vec<Pet>` |
| An object with `additionalProperties` only | `HashMap<String, T>` |
| An object with properties and `additionalProperties` | A struct with one more field, `#[serde(flatten)] pub additional_properties: HashMap<String, T>` |
| An object with no properties, a schema with no type | `HashMap<String, serde_json::Value>`, `serde_json::Value` |
| A `oneOf` or an `anyOf` | `#[serde(untagged)] pub enum Pet { Cat(Cat), Dog(Dog) }`. With a `discriminator`, the value of that property names the variant |
| A `$ref` | The name of the model, with its `use` |
| A `description` | A doc comment (`///`) above the type or the field |

`additionalProperties: true` and `additionalProperties: {}` mean the same
and give the same output: `T` is `serde_json::Value`.

Each model is in a file of its own, in the folder `types` below
`basePath` (`types/order.rs`). A file is a Rust module. The generator
also writes the `mod.rs` of `types`, which declares each file and makes
each model public from the folder:

```rust
pub mod order;
pub mod order_status;

pub use order::Order;
pub use order_status::OrderStatus;
```

The `mod.rs` of `basePath` declares the folder: `pub mod types;`. A
project reads a model as `types::Order`.

### A value that can be absent

A property that can be absent, or that can be `null`, is an `Option`.
So is a required property that is `readOnly` or `writeOnly`. One struct
serves the request and the response, and such a property is in only one
of the two.

```rust
#[serde(skip_serializing_if = "Option::is_none")]
pub notes: Option<String>,
```

serde reads an absent key and a `null` into `None`. When a property
that can be absent is `None`, serde writes no key for it. A required
property that is nullable has no `skip_serializing_if`, and serde
writes it as `null`.

A struct holds a model of its own cycle through a `Box`
(`pub parent: Option<Box<Category>>`), because a Rust struct cannot hold
itself. A `Vec` and a `HashMap` keep their items on the heap, so an item
needs no `Box`: `pub children: Vec<Category>`.

### A struct, an enum, or an alias

An object with properties is a struct. A string with an `enum` and a
union are an enum. Every other schema is an alias, a second name of the
Rust type: `pub type Tags = Vec<String>;`.

### An inline object, enum or union

Rust has no struct and no enum that a field can declare in place. The
parser makes each inline object, each inline union and each string with
an `enum` of two values or more a model. The name of the model comes
from its place in the document. The property `gift` of `Order` gives
`OrderPropertiesGift`, in the file `types/order_properties_gift.rs`.
Member 3 of an `anyOf` gives `…AnyOf3`. The count starts at 0, and a
`null` member counts. When a keyword next to the `anyOf` changes the
member, or the member is an inline `allOf` that the parser merges, the
name is `…AnyOfMerged3`. The field names that model, as
it names each component. An inline map is a model too, and it is an
alias: `pub type OrderPropertiesLabels = HashMap<String, String>;`.

The parser leaves a string with an `enum` of one value in place. The
generator declares an enum for it in the file of the model that uses
it. The name comes from the place too, in the same form:

```rust
pub enum CatPropertiesKind {
    #[serde(rename = "cat")]
    Cat,
}

pub struct Cat {
    pub kind: CatPropertiesKind,
}
```

The enum is public from the module of its file:
`types::cat::CatPropertiesKind`. A second value in the document makes
the string a model, with the same name, in a file of its own.

### A union

A `oneOf` or an `anyOf` is an enum with `#[serde(untagged)]`. Its JSON
is the JSON of a member, with nothing around it. This is the form that
OpenAPI has. A member that is a `$ref` gives a variant with the name of
its component. An inline object is a model, so it is a `$ref` too. Any
other member gives a variant with the name of its type (`String`,
`Array`). serde reads the JSON into the first variant that
takes it, in the order of the document.

A struct takes any JSON object that has its required properties. A
member that has an `enum` of one value for a property refuses each
other value, so a union of such members reads the correct member with
no `discriminator`. A member whose property is a plain string takes
each value, and the first member would take the JSON of each other
member. With a `discriminator`, the union thus reads the value of the
discriminator first, and the member that the value names reads the
JSON:

```rust
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(untagged)]
pub enum Shape {
    Circle(Circle),
    Square(Square),
}

impl<'de> Deserialize<'de> for Shape {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let value = serde_json::Value::deserialize(deserializer)?;

        match value.get("shape").and_then(serde_json::Value::as_str) {
            Some("round") => serde_json::from_value(value).map(Self::Circle).map_err(serde::de::Error::custom),
            Some("box" | "cube") => serde_json::from_value(value).map(Self::Square).map_err(serde::de::Error::custom),
            _ => Err(serde::de::Error::custom("`shape` names no member of the union")),
        }
    }
}
```

The values of a member come from the first of these that gives one:

1. The keys of `discriminator.mapping` that point at the member.
2. The values that the member allows for the property itself, such as
   `kind: { enum: ['cat'] }`.
3. The name of the schema of the member, as OpenAPI has it.

An inline object member has the name that the parser gives it, such as
`Figure_oneOf_0`. No JSON has that name as a value, so give such a
member an `enum` for the property, or a key in `mapping`. A member with
no value has no arm in the `match`.

Each member declares the discriminator as a property and writes it. So
serde writes the union as it writes the member.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`models/types/cake.rs`:

```rust
// @generated by Skmtc. Do not edit.

use serde::{Deserialize, Serialize};

use super::cake_properties_nutrition::CakePropertiesNutrition;
use super::decoration::Decoration;
use super::flavor::Flavor;
use super::money::Money;

/// A cake that the shop sells.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Cake {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    pub name: String,
    /// The stock number of the cake.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sku: Option<String>,
    pub flavor: Flavor,
    pub price: Money,
    pub layers: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vegan: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rating: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub decoration: Option<Decoration>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub nutrition: Option<CakePropertiesNutrition>,
    /// Notes for the bakers. The shop does not send them back.
    #[serde(rename = "recipeNotes", skip_serializing_if = "Option::is_none")]
    pub recipe_notes: Option<String>,
    /// Use `tags`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shape: Option<String>,
    #[serde(rename = "retiredAt", skip_serializing_if = "Option::is_none")]
    pub retired_at: Option<String>,
    #[serde(rename = "createdAt", skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,
}
```

`models/types/order.rs`:

```rust
// @generated by Skmtc. Do not edit.

use serde::{Deserialize, Serialize};

use super::customer::Customer;
use super::money::Money;
use super::order_item::OrderItem;
use super::order_properties_delivery::OrderPropertiesDelivery;
use super::order_status::OrderStatus;
use super::priority::Priority;

/// An order that the shop took.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Order {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    pub customer: Customer,
    pub items: Vec<OrderItem>,
    pub status: OrderStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub priority: Option<Priority>,
    pub total: Money,
    pub delivery: OrderPropertiesDelivery,
    #[serde(rename = "giftWrap", skip_serializing_if = "Option::is_none")]
    pub gift_wrap: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    #[serde(rename = "placedAt")]
    pub placed_at: String,
}
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-rust-serde/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-rust-serde)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Add the two crates to your `Cargo.toml`:

   ```toml
   [dependencies]
   serde = { version = "1", features = ["derive"] }
   serde_json = "1"
   ```

2. Point `basePath` at a folder below `src`, such as `./src/api`.
   Declare that folder once in your `lib.rs` or `main.rs`:
   `pub mod api;`. The models are then `api::types::Order`.
3. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. The
   files are then `order.rs`, which is where Rust looks for the module
   `order`. With the default suffix the output compiles too: the files
   are `order.generated.rs`, and the `mod.rs` names each one with
   `#[path = "order.generated.rs"]`.
4. Skmtc has no formatter for Rust. To format the output, run your
   formatter on it after `skmtc generate`, for example
   `rustfmt --edition 2021`. The generator does not wrap a long line, and
   `rustfmt` does.

## Limits

- A union with no `discriminator` takes the first member that reads the
  JSON. Two members with the same required properties are then both
  read as the first one. Give the union a `discriminator`, or give
  each member an `enum` of one value for the same property.
- An `enum` of one value that is not a property of a model has a long
  name. The schema of the first parameter of `GET /pets` gives
  `PathsPets…GetParameters0Schema`, in the file that uses it. Make
  such a string a component to give it a name.
- A union with a `discriminator` reads three kinds of value. They are a
  key of `mapping`, a value that a member allows for the property, and
  the name of the schema of a member. The generator matches a target of
  `mapping` with a member by the name of the member's `$ref`. An inline
  object member with no `enum` for the property has the name that the
  parser gives it as its value, which the JSON of an API does not use.
  Give such a member an `enum` for the property, or a key in `mapping`.
- Every string format is a `String`: `date-time`, `date`, `uuid`,
  `byte`. The output needs no crate for dates. To use `chrono` or `uuid`
  types, clone the generator and change `RsSerdeString` in
  `src/RsSerdeString.ts`.
- A property that can be absent and can also be `null` is one `Option`.
  serde writes no key for `None`, so the output cannot write `null`
  for such a property.
- An enum of strings refuses a value that the document does not list.
  An API that adds a value later breaks the read of old clients.
- An `enum` of a number or of a boolean is the type of the number or the
  boolean. Only a string with an `enum` is a Rust enum.
- An `allOf` that keeps a `$ref` fails the run. The message names the
  setting that makes the parser merge it
  (`settings.parse.intersections`).
- A component can be an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`). It gives an alias
  that refers to itself, which Rust refuses. Clone the generator and
  declare that model as a struct with one field.
- Rust code names some types with no path: `Option`, `Vec`, `Box`,
  `String`, `Result`, `HashMap`, `Serialize`, `Deserialize`. A model
  with such a name gets an underscore at its end: `Option_`, in the
  file `option.rs`. A field that is a keyword gets one too (`type_`),
  with `#[serde(rename = "type")]`.
- A name in a script with no case (`参数`) is the same as a type and as a
  module. Its module gets `_mod` at its end: `参数_mod.rs`.
- A field whose key starts with a digit starts with `x` (`2fa` is
  `x2fa`), with the key in `#[serde(rename = "2fa")]`.
- `rustdoc` reads a doc comment as Markdown. A code block with
  no language gets the language `text`. A block that has `rust` or an
  attribute of a doc test (`no_run`, also in `rust,json`) gets it too.
  Thus `cargo test` does not compile these blocks. `cargo doc` warns about a `[word]` that is
  not a link. `cargo clippy` warns about a list whose second line has no
  indent (`doc_lazy_continuation`). Each line of a description starts at
  its first character.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-rust-serde` copies the source into
your project. The names of the types, the fields and the variants, the
folder and the kind of each declaration are in `src/base.ts`. The traits that each type derives are in
`src/RsSerdeDerive.ts`. The Rust type of each schema type is one class
behind the router in `src/RsSerde.ts`.
