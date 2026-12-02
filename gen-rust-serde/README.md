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

Its style follows hand-written serde code: one module for each model,
names in the case that Rust expects, a `rename` only where the name on
the wire is another one, and an `Option` for a value that can be absent.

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
So is a required property that is `readOnly` or `writeOnly`: one struct
serves the request and the response, and such a property is in only one
of the two.

```rust
#[serde(skip_serializing_if = "Option::is_none")]
pub notes: Option<String>,
```

serde reads an absent key and a `null` into `None`. A property that can
be absent is left out of the JSON when it is `None`. A property that is
required and nullable has no `skip_serializing_if`, and is written as
`null`.

A struct holds a model of its own cycle through a `Box`
(`pub parent: Option<Box<Category>>`), because a Rust struct cannot hold
itself. A `Vec` and a `HashMap` keep their items on the heap, so an item
needs no `Box`: `pub children: Vec<Category>`.

### A struct, an enum, or an alias

An object with properties is a struct. A string with an `enum` and a
union are an enum. Every other schema is an alias, a second name of the
Rust type: `pub type Tags = Vec<String>;`.

### An inline object, enum or union

Rust has no struct and no enum that a field can declare in place. An
inline object, an inline string with an `enum` and an inline union are a
declaration of their own, in the file of the model that uses them. The
name comes from the place in the document: the property `gift` of
`Order` gives `OrderGift`, and member 2 of a union gives `…Variant2`.
The type is public from the module of its file:
`types::order::OrderGift`. When two places give one name (the
properties `type` and `_type` both give `MessageType`), the second type
gets a number: `MessageType2`.

### A union

A `oneOf` or an `anyOf` is an enum with `#[serde(untagged)]`: the JSON
of a member, with nothing around it, which is the form that OpenAPI has.
A member that is a `$ref` gives a variant with the name of its
component, and any other member a variant with the name of its type
(`String`, `Object`). serde reads the JSON into the first variant that
takes it, in the order of the document.

A struct takes any JSON object that has its required properties. So
with a `discriminator` that is a plain string in a member, the first
member would take the JSON of each other member. The union then reads
the value of the discriminator first, and the member that the value
names reads the JSON:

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

The values of a member are the keys of `discriminator.mapping` that
point at it. A member with no key has the name of its schema as its
value, as OpenAPI has it. A member that is not a `$ref` has no name, so
no value names it, and the `match` has no arm for it. Each member declares the discriminator as a
property and writes it, so the union is written as the member is.

A union whose members each allow only their own value for the
discriminator (an `enum` of one value in each) keeps the derived
`Deserialize`: a member then refuses the JSON of the others.

## Set up a project

1. Add the two crates to your `Cargo.toml`:

   ```toml
   [dependencies]
   serde = { version = "1", features = ["derive"] }
   serde_json = "1"
   ```

2. Point `basePath` at a folder below `src`, such as `./src/api`, and
   declare that folder once in your `lib.rs` or `main.rs`:
   `pub mod api;`. The models are then `api::types::Order`.
3. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. The
   files are then `order.rs`, which is where Rust looks for the module
   `order`. With the default suffix the output compiles too: the files
   are `order.generated.rs`, and the `mod.rs` names each one with
   `#[path = "order.generated.rs"]`.
4. Set `settings.formatter` to `"rustfmt --edition 2021"`. The generator
   does not wrap a long line, and `rustfmt` does.

## Limits

- A union with no `discriminator` takes the first member that reads the
  JSON. Two members with the same required properties are then both
  read as the first one. Give the union a `discriminator`.
- A union with a `discriminator` reads a value only when the value is a
  key of `mapping`, or the name of the schema of a member. The generator
  matches a target of `mapping` with a member by the name of the
  member's `$ref`. A member of such a union that is not a `$ref` is
  never read: make it a component.
- Every string format is a `String`: `date-time`, `date`, `uuid`,
  `byte`. The output needs no crate for dates. To use `chrono` or `uuid`
  types, clone the generator and change `RsSerdeString` in
  `src/RsSerdeString.ts`.
- A property that can be absent and can also be `null` is one `Option`.
  `None` is left out of the JSON, so the generator cannot write `null`
  for such a property.
- An enum of strings refuses a value that the document does not list.
  An API that adds a value later breaks the read of old clients.
- An `enum` of a number or of a boolean is the type of the number or the
  boolean. Only a string with an `enum` is a Rust enum.
- An `allOf` that keeps a `$ref` fails the run, and the message names
  the setting that makes the parser merge it
  (`settings.parse.intersections`).
- A component that is an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) gives an alias that
  refers to itself, which Rust refuses. Clone the generator and declare
  that model as a struct with one field.
- A model named as Rust code names a type with no path (`Option`,
  `Vec`, `Box`, `String`, `Result`, `HashMap`, `Serialize`,
  `Deserialize`) gets a trailing underscore: `Option_`, in the file
  `option.rs`. A field that is a keyword gets one too (`type_`), with
  `#[serde(rename = "type")]`.
- A name in a script with no case (`参数`) is the same as a type and as a
  module. Its module gets `_mod` at its end: `参数_mod.rs`.
- A field whose key starts with a digit starts with `x` (`2fa` is
  `x2fa`), with the key in `#[serde(rename = "2fa")]`.
- `rustdoc` reads a doc comment as Markdown. A code block of a
  description with no language gets the language `text`, so that
  `cargo test` does not compile it. A block that says `rust` is compiled
  as a doc test. `cargo doc` warns about a `[word]` that is not a link,
  and `cargo clippy` warns about a list whose second line has no indent
  (`doc_lazy_continuation`): each line of a description starts at its
  first character.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-rust-serde` copies the source into
your project. The names of the types, the fields and the variants, the
folder and the kind of each declaration are in `src/base.ts`. The traits that each type derives are in
`src/RsSerdeDerive.ts`. The Rust type of each schema type is one class
behind the router in `src/RsSerde.ts`.
