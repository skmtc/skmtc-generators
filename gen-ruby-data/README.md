# @skmtc/gen-ruby-data

A Ruby `Data` class for each object schema of an OpenAPI document. Each class
has `from_hash` to read a JSON object, and `as_json` and `to_json` to write one.
The output needs the standard library only, and targets Ruby 3.2 or later.

```ruby
module Orders
  autoload :OMIT, ::File.expand_path("../omit.rb", __dir__)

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
    # @!attribute [r] note
    #   @return [String, nil]
    Order = ::Data.define(:id, :status, :items, :shipping_address, :placed_at, :note) do
      def initialize(id:, status:, items:, shipping_address: nil, placed_at: nil, note: OMIT)
        super
      end

      # @param hash [Hash{String => Object}] The JSON object, as JSON.parse reads it.
      # @return [Order]
      def self.from_hash(hash)
        new(
          id: hash["id"],
          status: hash["status"],
          items: (hash["items"] || []).map { |item| OrderItem.from_hash(item) },
          shipping_address: hash["shippingAddress"] && Address.from_hash(hash["shippingAddress"]),
          placed_at: hash["placedAt"] && ::Time.iso8601(hash["placedAt"]),
          note: (hash.key?("note") ? hash["note"] : OMIT)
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
            "placedAt" => placed_at&.iso8601(6)
          }.compact,
          (note.equal?(OMIT) ? {} : {
            "note" => note
          })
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
these models copy from it, and where they differ.

## What it writes

| Schema                                              | Ruby                                                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| An object with properties                           | `Order = ::Data.define(…)`, with `from_hash`, `as_json` and `to_json`                                                           |
| A property                                          | A member in snake case (`shippingAddress` is `shipping_address`). The key of the JSON object stays as the document has it       |
| A property that can be absent                       | `initialize` with a default for the member: `nil`, or `OMIT` for a property that can also be `null`                             |
| A property that is `readOnly` or `writeOnly`        | Never required: its default in `initialize` is `nil`. A request has no `readOnly` member, and a response has no `writeOnly` one |
| `additionalProperties` beside properties            | One more member, `additional_properties`, with each key that is not a property: `Hash{String => T}`                             |
| A string with an `enum`, as a component             | `module OrderStatus`, with a constant for each value (`OrderStatus::PENDING`) and `ALL`                                         |
| A string, an integer, a number, a boolean           | `String`, `Integer`, `Numeric`, `Boolean`: the value as `JSON.parse` reads it                                                   |
| A string with the format `date-time`                | `Time`, read with `::Time.iso8601` and written with `iso8601(6)`                                                                |
| A string with the format `date`                     | `Date`, read with `::Date.iso8601` and written with `iso8601`                                                                   |
| An array                                            | `Array<Pet>`. Each item is changed when it has two forms: `map { \|item\| Pet.from_hash(item) }`                                |
| An object with `additionalProperties` only          | `Hash{String => T}`, changed with `transform_values` in the same way                                                            |
| An object with no properties, a schema with no type | `Hash{String => Object}`, `Object`                                                                                              |
| A `oneOf` with a discriminator that has a `mapping` | The class of the member that the mapping names for the value: `Cat, Dog, Hash{String => Object}`                                |
| Any other `oneOf` or `anyOf`                        | `Object`: the value as `JSON.parse` read it                                                                                     |
| A `$ref` to an object                               | The name of its class                                                                                                           |
| A `$ref` to an enum                                 | A `String`. Its type names the module of the values (`OrderStatus`)                                                             |
| An inline object in a property                      | A component of its own: a class in a file of its own, `OrderPropertiesGift`                                                     |
| A description                                       | The comment above the class, or the text of the `@return` tag of the member                                                     |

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
model with the name `Data` or `Time` does not replace them.

### A value that can be absent

A property that can be absent, or that can be `null`, is `nil` in Ruby. Its type
says so (`[Address, nil]`). In `initialize`, a property that can be absent has a
default, so you give only the members that you have:

```ruby
Orders::Models::Order.new(id: "o-1", status: Orders::Models::OrderStatus::PENDING, items: [])
```

A class has `initialize` only when a member has a default. `Data` requires each
member itself.

`as_json` writes each member by this rule:

| The property                           | Its default | `as_json`                                             |
| -------------------------------------- | ----------- | ----------------------------------------------------- |
| The document requires it               | None        | Always writes it. `nil` becomes `null`                |
| It can be absent                       | `nil`       | Leaves it out when it is `nil`                        |
| It can be absent, and it can be `null` | `OMIT`      | Leaves it out when it is `OMIT`. `nil` becomes `null` |

So a request can clear a value:

```ruby
Orders::Models::Order.new(id: "o-1", status: "pending", items: []).as_json
# no "note" key

Orders::Models::Order.new(id: "o-1", status: "pending", items: [], note: nil).as_json
# "note" => nil
```

`OMIT` is one constant of the root module, in a file that you write by hand:
`omit.rb`. `base-files/omit.rb` in this package is a copy to start from. Step 2
of "Set up a project" has the details. A model loads the file on the first read
of `OMIT`.

`from_hash` gives `OMIT` for such a member when its key is absent, and `nil`
when the value is `null`. So `as_json` writes the same keys that `from_hash`
read, and you can send a model from a response back with no change. Compare a
member with `OMIT` by `equal?`: `note.equal?(OMIT)`. `OMIT.inspect` gives
`"OMIT"`.

An array or a map that the document requires is the empty value when the server
sends `null`: `(hash["items"] || [])`.

### The other keys of an object

An object with `additionalProperties` beside its properties has one more member,
`additional_properties`. `from_hash` puts each key that is not a property there
(`hash.except("id")`). `as_json` writes those keys first, so a property replaces
a key of the same name. In `initialize` the default of the member is `{}`.

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: `Hash{String => Object}`, with each value as `JSON.parse`
read it.

`additionalProperties: false` gives no such member. Neither does an object that
does not have the keyword.

### A union

`from_hash` reads a `oneOf` with a discriminator into the class of its member.
The discriminator must have a `mapping`. The mapping alone selects the member,
so the discriminator property can be a plain string in each member.

```ruby
pet: hash["pet"] && (case hash["pet"]["kind"] when "cat" then Cat.from_hash(hash["pet"]) when "dog" then Dog.from_hash(hash["pet"]) else hash["pet"] end)
```

A value that the mapping does not have stays the hash, so a member that the API
adds later does not fail. `as_json` calls `as_json` on a value that has the
method, and writes any other value as it is.

### A model that refers to another one

A file reads the class of another file with `autoload`, and not with `require`.
Ruby then loads the other file the first time that code reads the class. That
first read is in `from_hash`. So a model can refer to itself, and two models can
refer to each other, with no warning and in any load order.

### A model with no class

Ruby has a declaration for an object with properties and for an enum. It has no
name for any other type: an array, a map, a number, a string with a format, a
union. Such a component gets no file. A reference to it renders the schema of
the component: a member that refers to
`Tags: { type: array, items: { type: string } }` is an `Array<String>`.

### An inline object

The parser makes each inline object a component. The position of the object
gets a `$ref` to that component. The name of the component comes from its place
in the document. So an inline object is a class in a file of its own, as each
other model is:

- The property `gift` of `Order` gives `OrderPropertiesGift`, in
  `models/order_properties_gift.generated.rb`.
- The items of the array `Legs` give `LegsItems`.
- The body of `POST /pets` in `@skmtc/gen-ruby-faraday` gives `CreateApiPetsBody`.

The parser does the same for an inline enum of two values or more, a union and a
map.

### Names

A member whose name is a method of every Ruby value gets an underscore at its
end: `class` is `class_`, and `hash` is `hash_`. A keyword does too (`end_`). A
name that starts with a digit starts with `x_`: `2nd line` is `x_2nd_line`. Two
keys that give one name (`user-id` and `user_id`) give `user_id` and `user_id2`.
A property with the name `as_json` or `to_json` gets a number too.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`orders/models/cake.generated.rb`:

```ruby
# frozen_string_literal: true

# Code generated by Skmtc. DO NOT EDIT.

require "json"
require "time"

module Orders
  autoload :OMIT, ::File.expand_path("../omit.rb", __dir__)

  module Models
    autoload :Flavor, ::File.expand_path("flavor.generated.rb", __dir__)
    autoload :Inscription, ::File.expand_path("inscription.generated.rb", __dir__)
    autoload :Money, ::File.expand_path("money.generated.rb", __dir__)
    autoload :Topper, ::File.expand_path("topper.generated.rb", __dir__)

    # A cake that the shop sells.
    #
    # @!attribute [r] id
    #   @return [String, nil]
    # @!attribute [r] name
    #   @return [String]
    # @!attribute [r] sku
    #   @return [String, nil] The stock number of the cake.
    # @!attribute [r] flavor
    #   @return [Flavor]
    # @!attribute [r] price
    #   @return [Money]
    # @!attribute [r] layers
    #   @return [Integer]
    # @!attribute [r] vegan
    #   @return [Boolean, nil]
    # @!attribute [r] rating
    #   @return [Numeric, nil]
    # @!attribute [r] tags
    #   @return [Array<String>, nil]
    # @!attribute [r] decoration
    #   @return [Topper, Inscription, Hash{String => Object}, nil]
    # @!attribute [r] nutrition
    #   @return [Hash{String => Numeric}, nil]
    # @!attribute [r] recipe_notes
    #   @return [String, nil] Notes for the bakers. The shop does not send them back.
    # @!attribute [r] shape
    #   @return [String, nil] Use `tags`.
    # @!attribute [r] retired_at
    #   @return [Time, nil]
    # @!attribute [r] created_at
    #   @return [Time, nil]
    Cake = ::Data.define(:id, :name, :sku, :flavor, :price, :layers, :vegan, :rating, :tags, :decoration, :nutrition, :recipe_notes, :shape, :retired_at, :created_at) do
      def initialize(name:, flavor:, price:, layers:, id: nil, sku: nil, vegan: nil, rating: nil, tags: nil, decoration: nil, nutrition: nil, recipe_notes: nil, shape: nil, retired_at: OMIT, created_at: nil)
        super
      end

      # @param hash [Hash{String => Object}] The JSON object, as JSON.parse reads it.
      # @return [Cake]
      def self.from_hash(hash)
        new(
          id: hash["id"],
          name: hash["name"],
          sku: hash["sku"],
          flavor: hash["flavor"],
          price: Money.from_hash(hash["price"]),
          layers: hash["layers"],
          vegan: hash["vegan"],
          rating: hash["rating"],
          tags: hash["tags"],
          decoration: hash["decoration"] && (case hash["decoration"]["kind"] when "topper" then Topper.from_hash(hash["decoration"]) when "inscription" then Inscription.from_hash(hash["decoration"]) else hash["decoration"] end),
          nutrition: hash["nutrition"],
          recipe_notes: hash["recipeNotes"],
          shape: hash["shape"],
          retired_at: (hash.key?("retiredAt") ? hash["retiredAt"] && ::Time.iso8601(hash["retiredAt"]) : OMIT),
          created_at: hash["createdAt"] && ::Time.iso8601(hash["createdAt"])
        )
      end

      # @return [Hash{String => Object}] The JSON object, with the keys of the document.
      def as_json(*)
        {
          "name" => name,
          "flavor" => flavor,
          "price" => price.as_json,
          "layers" => layers
        }.merge(
          {
            "id" => id,
            "sku" => sku,
            "vegan" => vegan,
            "rating" => rating,
            "tags" => tags,
            "decoration" => (decoration.respond_to?(:as_json) ? decoration.as_json : decoration),
            "nutrition" => nutrition,
            "recipeNotes" => recipe_notes,
            "shape" => shape,
            "createdAt" => created_at&.iso8601(6)
          }.compact,
          (retired_at.equal?(OMIT) ? {} : {
            "retiredAt" => retired_at&.iso8601(6)
          })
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

`orders/models/order.generated.rb`:

```ruby
# frozen_string_literal: true

# Code generated by Skmtc. DO NOT EDIT.

require "json"
require "time"

module Orders
  autoload :OMIT, ::File.expand_path("../omit.rb", __dir__)

  module Models
    autoload :Customer, ::File.expand_path("customer.generated.rb", __dir__)
    autoload :Money, ::File.expand_path("money.generated.rb", __dir__)
    autoload :OrderItem, ::File.expand_path("order_item.generated.rb", __dir__)
    autoload :OrderStatus, ::File.expand_path("order_status.generated.rb", __dir__)

    # An order that the shop took.
    #
    # @!attribute [r] id
    #   @return [String, nil]
    # @!attribute [r] customer
    #   @return [Customer]
    # @!attribute [r] items
    #   @return [Array<OrderItem>]
    # @!attribute [r] status
    #   @return [OrderStatus]
    # @!attribute [r] priority
    #   @return [Integer, nil]
    # @!attribute [r] total
    #   @return [Money]
    # @!attribute [r] delivery
    #   @return [Object]
    # @!attribute [r] gift_wrap
    #   @return [Boolean, nil]
    # @!attribute [r] notes
    #   @return [String, nil]
    # @!attribute [r] placed_at
    #   @return [Time]
    Order = ::Data.define(:id, :customer, :items, :status, :priority, :total, :delivery, :gift_wrap, :notes, :placed_at) do
      def initialize(customer:, items:, status:, total:, delivery:, placed_at:, id: nil, priority: nil, gift_wrap: nil, notes: OMIT)
        super
      end

      # @param hash [Hash{String => Object}] The JSON object, as JSON.parse reads it.
      # @return [Order]
      def self.from_hash(hash)
        new(
          id: hash["id"],
          customer: Customer.from_hash(hash["customer"]),
          items: (hash["items"] || []).map { |item| OrderItem.from_hash(item) },
          status: hash["status"],
          priority: hash["priority"],
          total: Money.from_hash(hash["total"]),
          delivery: hash["delivery"],
          gift_wrap: hash["giftWrap"],
          notes: (hash.key?("notes") ? hash["notes"] : OMIT),
          placed_at: ::Time.iso8601(hash["placedAt"])
        )
      end

      # @return [Hash{String => Object}] The JSON object, with the keys of the document.
      def as_json(*)
        {
          "customer" => customer.as_json,
          "items" => items.map { |item| item.as_json },
          "status" => status,
          "total" => total.as_json,
          "delivery" => delivery,
          "placedAt" => placed_at.iso8601(6)
        }.merge(
          {
            "id" => id,
            "priority" => priority,
            "giftWrap" => gift_wrap
          }.compact,
          (notes.equal?(OMIT) ? {} : {
            "notes" => notes
          })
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

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-ruby-data/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-ruby-data)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your Ruby module. The module gets the name
   of that folder: `./lib/pet_store` gives `module PetStore`. A folder with no
   letter and no digit in its name gives `module Api`.
2. Copy `base-files/omit.rb` into that folder, and change `module Api` to the
   name of your module. The generator does not change this file. A project with
   `@skmtc/gen-ruby-faraday` copies the same file from that package.
3. Skmtc has no formatter for Ruby. To format the output, run your formatter on
   it after `skmtc generate`, for example `rubocop -A`. The generator does not
   wrap a long line.

## Limits

- A `oneOf` or an `anyOf` with no discriminator stays as `JSON.parse` read it: a
  hash, an array or a scalar. So does one whose discriminator has no `mapping`.
  Its type is `Object`. Read it into the member you expect:
  `Orders::Models::Cat.from_hash(pet)`.
- An enum is a `String` in a member. So a value that the API adds later gives no
  error. A string enum of two values or more gets a module of constants. An enum
  of numbers gets none.
- An array or a map that can be absent is `nil`, and not an empty value.
- `as_json` writes a `Time` with six digits of a second. A value with no
  fraction gets six zeros (`10:00:00.000000Z`), which is the same instant.
  `Time` drops a fraction below a microsecond.
- Ruby freezes a `Data` value. It does not freeze the arrays and the hashes that
  the value holds.
- A component that is only a `$ref` to another component gets a class of its
  own, with the same members. The two classes are not equal.
- An `allOf` that keeps a `$ref` fails the run. The message names the setting
  that makes the parser merge it (`settings.parse.intersections`).
- A component can be an array or a map of itself:
  `Tree: { type: array, items: { $ref: Tree } }`. It has no declaration, and its
  type has no end. The `$ref` back to it is `Object`, so the type is
  `Array<Object>`, and the values inside it stay as `JSON.parse` read them. Two
  or more such components that refer to each other get the same type.
- A description beside an inline object moves to its component. The comment of
  the class has it, and the `@return` tag of the member does not.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-ruby-data` copies the source into your
project. The names, the formats, the folder of the models and the models that
get a declaration are in `src/base.ts`. The Ruby of each schema type is one
class behind the router in `src/RubyData.ts`.
