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
| A `oneOf` or an `anyOf` | `#[serde(untagged)] pub enum Pet { Cat(Cat), Dog(Dog) }` |
| A `$ref` | The name of the model, with its `use` |
| A `description` | A doc comment (`///`) above the type or the field |

Each model is in a file of its own (`order.rs`), and every file is in
one folder. A file is a Rust module. The generator also writes the
`mod.rs` of the folder, which declares each file and makes each model
public from the folder:

```rust
pub mod order;
pub mod order_status;

pub use order::Order;
pub use order_status::OrderStatus;
```

### A value that can be absent

A property that can be absent, or that can be `null`, is an `Option`:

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
`Order` gives `OrderGift`. The type is public from the module of its
file: `models::order::OrderGift`.

### A union

A `oneOf` or an `anyOf` is an enum with `#[serde(untagged)]`: the JSON
of a member, with nothing around it, which is the form that OpenAPI has.
A member that is a `$ref` gives a variant with the name of its
component, and any other member a variant with the name of its type
(`String`, `Object`). serde reads the JSON into the first variant that
takes it, in the order of the document.

## Set up a project

1. Add the two crates to your `Cargo.toml`:

   ```toml
   [dependencies]
   serde = { version = "1", features = ["derive"] }
   serde_json = "1"
   ```

2. Point `basePath` at a folder below `src`, such as `./src/models`, and
   declare that folder once in your `lib.rs` or `main.rs`:
   `pub mod models;`.
3. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. The
   files are then `order.rs`, which is where Rust looks for the module
   `order`. With the default suffix the output compiles too: the files
   are `order.generated.rs`, and the `mod.rs` names each one with
   `#[path = "order.generated.rs"]`.
4. Set `settings.formatter` to `"rustfmt --edition 2021"`. The generator
   does not wrap a long line, and `rustfmt` does.

## Limits

- A union is `untagged`, with or without a `discriminator`. serde takes
  the first member that reads the JSON, so two members with the same
  required properties are both read as the first one. Give the property
  of the discriminator an `enum` of one value in each member, and each
  member then refuses the JSON of the others.
- Every string format is a `String`: `date-time`, `uuid`, `byte`. The
  output needs no crate for dates.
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
- Two inline schemas of one model can give one name: the properties
  `type` and `_type` both give `MessageType`. The run fails with
  `has two schemas for the type 'MessageType'`, and the message names
  the place of each. Move one of them to `components.schemas`, in the
  document or with an overlay, or change the name in a clone of the
  generator (`src/base.ts`).
- A model named as generated code names a type (`Option`, `Vec`, `Box`,
  `String`, `HashMap`, `Serialize`, `Deserialize`, `Result`) gets the
  suffix `Model`: `OptionModel`. So does a model named `ApiClient` or
  `ApiError`, which a service of `@skmtc/gen-rust-reqwest` reads beside
  its models. A component named `OptionModel` beside
  `Option` then fails the run with `Registered definition mismatch`.
- `rustdoc` reads a doc comment as Markdown. A description with a code
  block in three backticks and no language is read as Rust code, and
  `cargo test` compiles it. `cargo build` and `cargo check` do not read
  it.
- Every generated file must be in one folder. A model refers to another
  one through `super`, and the engine does not know the path of a file
  from the root of the crate.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-rust-serde` copies the source into
your project. The names and the kind of each declaration are in
`src/base.ts`. The traits that each type derives are in
`src/RsSerdeDerive.ts`. The Rust type of each schema type is one class
behind the router in `src/RsSerde.ts`.
