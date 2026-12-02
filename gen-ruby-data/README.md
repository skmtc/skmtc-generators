# @skmtc/gen-ruby-data

A Ruby `Data` class for each object schema of an OpenAPI document, with
`from_hash` to read a JSON object, and `as_json` and `to_json` to write one. The
output needs the standard library only, and targets Ruby 3.2 or later.

```ruby
module Orders
  module Models
    autoload :Address, ::File.expand_path("address.generated.rb", __dir__)
    autoload :OrderItem, ::File.expand_path("order_item.generated.rb", __dir__)
    autoload :OrderStatus, ::File.expand_path("order_status.generated.rb", __dir__)

    # An order.
    #
    # @!attribute [r] id
    #   @return [String] The id of the order.
    # @!attribute [r] status
    #   @return [OrderStatus]
    # @!attribute [r] items
    #   @return [Array<OrderItem>]
    # @!attribute [r] shipping_address
    #   @return [Address, nil]
    # @!attribute [r] placed_at
    #   @return [Time, nil]
    Order = ::Data.define(:id, :status, :items, :shipping_address, :placed_at) do
      def initialize(id:, status:, items:, shipping_address: nil, placed_at: nil)
        super
      end

      # @param hash [Hash{String => Object}] The JSON object, as JSON.parse reads it.
      # @return [Order]
      def self.from_hash(hash)
        new(
          id: hash["id"],
          status: hash["status"],
          items: hash["items"].map { |item| OrderItem.from_hash(item) },
          shipping_address: hash["shippingAddress"] && Address.from_hash(hash["shippingAddress"]),
          placed_at: hash["placedAt"] && ::Time.iso8601(hash["placedAt"])
        )
      end

      # @return [Hash{String => Object}] The JSON object, with the keys of the document.
      def as_json(*)
        {
          "id" => id,
          "status" => status,
          "items" => items.map { |item| item.as_json }
        }.merge(
          {
            "shippingAddress" => shipping_address&.as_json,
            "placedAt" => placed_at&.iso8601
          }.compact
        )
      end

      # @return [String] The JSON text.
      def to_json(*args)
        as_json.to_json(*args)
      end
    end
  end
end
```

Use it with `json` of the standard library:

```ruby
require_relative "orders/models.generated"

order = Orders::Models::Order.from_hash(JSON.parse(body))
order.items.first.sku
JSON.generate(order)
```

A `Data` value cannot change, and two values with equal members are equal.
`order.with(status: "shipped")` gives a changed copy, and `order.to_h` gives the
members by their names, as for any `Data` value.

The style follows `workos/workos-ruby`. The skill `skmtc-lang-ruby` lists what
is copied from it, and where these models differ.

## What it writes

| Schema                                              | Ruby                                                                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                           | `Order = ::Data.define(…)`, with `initialize`, `from_hash`, `as_json` and `to_json`                                       |
| A property                                          | A member in snake case (`shippingAddress` is `shipping_address`). The key of the JSON object stays as the document has it |
| A string with an `enum`, as a component             | `module OrderStatus`, with a constant for each value (`OrderStatus::PENDING`) and `ALL`                                   |
| A string, an integer, a number, a boolean           | `String`, `Integer`, `Numeric`, `Boolean`: the value as `JSON.parse` reads it                                             |
| A string with the format `date-time`                | `Time`, read with `::Time.iso8601` and written with `iso8601`                                                             |
| A string with the format `date`                     | `Date`, read with `::Date.iso8601` and written with `iso8601`                                                             |
| An array                                            | `Array<Pet>`. Each item is changed when it has two forms: `map { \|item\| Pet.from_hash(item) }`                          |
| An object with `additionalProperties` only          | `Hash{String => T}`, changed with `transform_values` in the same way                                                      |
| An object with no properties, a schema with no type | `Hash{String => Object}`, `Object`                                                                                        |
| A `oneOf` or an `anyOf`                             | `Object`: the value as `JSON.parse` read it                                                                               |
| A `$ref` to an object                               | The name of its class                                                                                                     |
| A `$ref` to an enum                                 | A `String`. Its type names the module of the values (`OrderStatus`)                                                       |
| An inline object in a property                      | A class that the class of the property holds: `Order::Gift`                                                               |
| A description                                       | The comment above the class, or the text of the `@return` tag of the member                                               |

The types are in YARD tags, above the class. Ruby does not check them.

### Files and modules

Each model is in a file of its own, in the folder `models` of the project:
`models/order.generated.rb`. The folder of the project gives the root module,
and `models` gives the module `Models`: `./lib/orders` gives
`Orders::Models::Order`. So a model can have the name of a class of the root
module, such as a hand-written `Client` or `Error`.

`models.generated.rb` names the file of each model. Load that one file, and Ruby
loads the file of a model the first time that code reads the model.

Generated code reads the classes of Ruby from the top (`::Data`, `::Time`), so a
model named `Data` or `Time` does not replace them.

### A value that can be absent

A property that can be absent, or that can be `null`, is `nil` in Ruby. Its type
says so (`[Address, nil]`). In `initialize`, a property that can be absent has
the default `nil`, so you give only the members that you have:

```ruby
Orders::Models::Order.new(id: "o-1", status: Orders::Models::OrderStatus::PENDING, items: [])
```

`as_json` always writes a member that the document requires: one that is `nil`
is sent as `null`. It leaves out any other member that is `nil`.

### A model that refers to another one

A file reads the class of another file with `autoload`, and not with `require`.
Ruby then loads the other file the first time that code reads the class, which
is when `from_hash` runs. So a model can refer to itself, and two models can
refer to each other, with no warning and in any load order.

### A model with no class

Ruby has a declaration for an object with properties and for an enum. It has no
name for any other type. A component that is an array, a map, a number, a string
with a format or a union gets no file, and a reference to it is written as its
own schema is: a member that refers to
`Tags: { type: array, items: { type: string } }` is an `Array<String>`.

### An inline object

An inline object in a property is a class that the class of the property holds.
The property `gift` of `Order` gives `Order::Gift`, declared below `Order` in
the file of `Order`. A component cannot have that name, so the property `amount`
of `Transfer` and a component `TransferAmount` are two classes.

An inline object that no class holds, such as the body of a request in
`@skmtc/gen-ruby-faraday`, is a class in a file of its own. Its name comes from
its place in the document.

### Names

A member whose name is a method of every Ruby value gets a trailing underscore:
`class` is `class_`, and `hash` is `hash_`. A keyword does too (`end_`). A name
that starts with a digit starts with `x_`. Two keys that give one name
(`user-id` and `user_id`) give `user_id` and `user_id2`. A property named
`as_json` or `to_json` gets a number too.

## Set up a project

1. Point `basePath` at the folder of your Ruby module. The module gets the name
   of that folder: `./lib/pet_store` gives `module PetStore`. A folder with no
   letter and no digit in its name gives `module Api`.
2. Set `settings.formatter` to a formatter such as `"rubocop -A"` in
   `skmtc.config.json`. The generator does not wrap a long line.

## Limits

- A `oneOf` or an `anyOf` is the value as `JSON.parse` read it: a hash, an array
  or a scalar. The JSON does not say which member a value is. Read it into the
  member you expect: `Orders::Models::Cat.from_hash(pet)`.
- An enum is a `String` where it is a member, so a value that the API adds later
  is read with no error. Only a component that is a string enum gets a module of
  constants. An enum of numbers gets none.
- An array or a map that is absent is `nil`, and not an empty value.
- A `Data` value is frozen. The arrays and the hashes that it holds are not.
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
- A component that is an array of inline objects has no class, so each class
  that refers to it holds a class for the item (`Order::TagsItem`).
- Two inline objects that no class holds can give one name, or the name of a
  component. The run then fails with `Registered definition mismatch` or
  `has two schemas for the constant`. Move one of the two to
  `components.schemas` under a name of its own: in the document, or with an
  overlay.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-ruby-data` copies the source into your
project. The names, the formats, the folder of the models and the models that
get a declaration are in `src/base.ts`. The Ruby of each schema type is one
class behind the router in `src/RubyData.ts`.
