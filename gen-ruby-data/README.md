# @skmtc/gen-ruby-data

A Ruby `Data` class for each object schema of an OpenAPI document, with
`from_hash` to read a JSON object and `to_h` to write one. The output needs the
standard library only, and targets Ruby 3.2 or later.

```ruby
module Orders
  autoload :Address, File.join(__dir__, "address.generated.rb")
  autoload :OrderItem, File.join(__dir__, "order_item.generated.rb")

  # An order.
  Order = Data.define(:id, :status, :items, :shipping_address, :placed_at) do
    # @param id [String] The id of the order.
    # @param status [String]
    # @param items [Array<OrderItem>]
    # @param shipping_address [Address, nil]
    # @param placed_at [Time, nil]
    def initialize(id:, status:, items:, shipping_address: nil, placed_at: nil)
      super
    end

    # @param hash [Hash] The JSON object, as JSON.parse reads it.
    # @return [Order]
    def self.from_hash(hash)
      new(
        id: hash["id"],
        status: hash["status"],
        items: hash["items"].map { |item| OrderItem.from_hash(item) },
        shipping_address: hash["shippingAddress"]&.then { |value| Address.from_hash(value) },
        placed_at: hash["placedAt"]&.then { |value| Time.iso8601(value) }
      )
    end

    # @return [Hash] The JSON object, for JSON.generate.
    def to_h
      {
        "id" => id,
        "status" => status,
        "items" => items.map { |item| item.to_h },
        "shippingAddress" => shipping_address&.to_h,
        "placedAt" => placed_at&.iso8601
      }.compact
    end
  end
end
```

Use it with `json` of the standard library:

```ruby
require "json"

order = Orders::Order.from_hash(JSON.parse(body))
order.items.first.sku
JSON.generate(order.to_h)
```

A `Data` value cannot change, and two values with equal members are equal.
`order.with(status: "shipped")` gives a changed copy.

## What it writes

| Schema                                              | Ruby                                                                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                           | `Order = Data.define(…)`, with `initialize`, `from_hash` and `to_h`                                                       |
| A property                                          | A member in snake case (`shippingAddress` is `shipping_address`). The key of the JSON object stays as the document has it |
| A string with an `enum`, as a component             | `module OrderStatus`, with a constant for each value (`OrderStatus::PENDING`)                                             |
| A string, an integer, a number, a boolean           | `String`, `Integer`, `Numeric`, `Boolean`: the value as `JSON.parse` reads it                                             |
| A string with the format `date-time`                | `Time`, read with `Time.iso8601` and written with `iso8601`                                                               |
| A string with the format `date`                     | `Date`, read with `Date.iso8601` and written with `iso8601`                                                               |
| An array                                            | `Array<Pet>`. Each item is changed when it has two forms: `map {                                                          |
| An object with `additionalProperties` only          | `Hash{String => T}`, changed with `transform_values` in the same way                                                      |
| An object with no properties, a schema with no type | `Hash{String => Object}`, `Object`                                                                                        |
| A `oneOf` or an `anyOf`                             | `Object`: the value as `JSON.parse` read it                                                                               |
| A `$ref` to an object                               | The name of its class                                                                                                     |
| A description                                       | The comment above the class, or the text of the `@param` tag of the member                                                |

The types are in YARD tags, above `initialize`. Ruby does not check them.

Each class is in a file of its own (`order.generated.rb`), and every file is in
one folder. The files of one folder are one module, named after the folder:
`./lib/orders` gives `module Orders`.

### A value that can be absent

A property that can be absent, or that can be `null`, is `nil` in Ruby. Its type
says so (`[Address, nil]`), and it is read and written with safe navigation
(`&.`). In `initialize`, a property that can be absent has the default `nil`, so
you give only the members that you have:

```ruby
Orders::Order.new(id: "o-1", status: Orders::OrderStatus::PENDING, items: [])
```

`to_h` leaves out each member that is `nil`.

### A model that refers to another one

A file reads the class of another file with `autoload`, and not with `require`.
Ruby then loads the other file the first time that code reads the class, which
is when `from_hash` runs. So a model can refer to itself, and two models can
refer to each other, with no warning and in any load order. Load one file, or
all of them:

```ruby
Dir[File.join(__dir__, "orders", "*.rb")].each { |file| require file }
```

### A model with no class

Ruby has a declaration for an object with properties and for an enum. It has no
name for any other type. A component that is an array, a map, a number, a string
with a format or a union gets no file, and a reference to it is written as its
own schema is: a member that refers to
`Tags: { type: array, items: { type: string } }` is an `Array<String>`.

### An inline object

An inline object is a class of its own, in a file of its own
(`order_gift.generated.rb`), so that each file that uses it finds one
declaration. Its name comes from its place in the document: the property `gift`
of `Order` gives `OrderGift`.

### Names

A member whose name is a method of every Ruby value gets a trailing underscore:
`class` is `class_`, and `hash` is `hash_`. A keyword does too (`end_`). A name
that starts with a digit starts with `x_`. Two keys that give one name
(`user-id` and `user_id`) give `user_id` and `user_id2`.

## Set up a project

1. Point `basePath` at the folder of your Ruby module. The module gets the name
   of that folder: `./lib/pet_store` gives `module PetStore`. A folder with no
   letter and no digit in its name gives `module Api`.
2. Set `settings.formatter` to a formatter such as `"rubocop -A"` in
   `skmtc.config.json`. The generator does not wrap a long line.

## Limits

- A `oneOf` or an `anyOf` is the value as `JSON.parse` read it: a hash, an array
  or a scalar. The JSON does not say which member a value is. Read it into the
  member you expect: `Orders::Cat.from_hash(pet)`.
- An enum is a `String` where it is a member. Only a component that is a string
  enum gets a module of constants. An enum of numbers gets none.
- `to_h` leaves out each member that is `nil`. So a property that is required
  and `null` is not sent.
- A `Time` is written with `iso8601`, which has no fraction of a second.
- A class of an object with `additionalProperties` keeps its declared properties
  only.
- A component that is only a `$ref` to another `$ref` gets no class. A reference
  to it is a reference to the model at the end.
- An `allOf` that keeps a `$ref` fails the run, and the message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- A component that is an array or a map of itself
  (`Tree: { type: array, items: { $ref: Tree } }`) has no class to stop at. The
  run fails with `Maximum call stack size exceeded`, and names the model that
  refers to it.
- Every class is in one module, so each name must be different in the whole
  module. An inline object and a component can give one name: the property
  `amount` of `Transfer`, beside a component `TransferAmount`. The run then
  fails with `Registered definition mismatch` or
  `has two schemas for the constant`. Give one of the two another name in the
  document or with an overlay, or change the name in a clone of the generator
  (`src/base.ts`).
- The model of a reference is read by its name alone, so every file must be in
  one folder.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-ruby-data` copies the source into your
project. The names, the formats and the models that get a declaration are in
`src/base.ts`. The Ruby of each schema type is one class behind the router in
`src/RubyData.ts`.
