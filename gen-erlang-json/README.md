# @skmtc/gen-erlang-json

An Erlang module for each schema of an OpenAPI document. The module has the type
of the schema, and the functions that read and write it with the `json` module
of OTP. The output needs no package outside OTP, and targets Erlang/OTP 27 or
later.

```erlang
-module(order_model).
-moduledoc "An order.".

-export([
    decode/1,
    encode/1,
    from_json/1
]).
-export_type([t/0]).

-doc "An order.".
-type t() :: #{
    %% The id of the order.
    id := binary(),
    status := order_status_model:t(),
    items := [order_item_model:t()],
    shippingAddress => address_model:t(),
    notes => binary() | null
}.
```

```erlang
Order = order_model:decode(Body),
#{id := Id, status := shipped} = Order,
Body2 = order_model:encode(Order#{notes => <<"Leave at the door.">>}).
```

Its style is that of `erlef/oidcc`, a hand-written Erlang client on the same
`json` module. A type names each field. A value of an enum is an atom, and a
string is a binary. Each module has one type, `t()`. A model is a map with atom
keys, and not a record.

## Set up a project

1. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. You must do
   this step. Erlang reads the name of a file as the name of its module, and
   `order_model.generated.erl` is not a module name. With the default suffix the
   run fails, and the message names the setting.
2. Point `basePath` at the `src` folder of your application.
3. Run `erlfmt` on the output, if your project uses it. The generator does not
   wrap lines.

## What it writes

| Schema                                                                  | Erlang                                                                                                           |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| An object with properties                                               | A map with an atom key for each property: `#{id := binary()}`                                                    |
| A property                                                              | `:=` when it is required, `=>` when it can be absent                                                             |
| A string with an `enum`                                                 | An atom for each value, and `binary()` for a value that the enum does not have: `pending \| shipped \| binary()` |
| A string, for each format                                               | `binary()`                                                                                                       |
| An integer, for each format                                             | `integer()`. With an `enum`, its values: `1 \| 2 \| 3`                                                           |
| A number, for each format                                               | `number()`                                                                                                       |
| A boolean                                                               | `boolean()`                                                                                                      |
| An array                                                                | A list: `[order_item_model:t()]`                                                                                 |
| An object with `additionalProperties`                                   | Binary keys: `#{binary() => integer()}`, after the properties when it has both                                   |
| An object with no properties, a schema with no type                     | `#{binary() => json:decode_value()}`, `json:decode_value()`                                                      |
| `additionalProperties: false`                                           | The same as no `additionalProperties`                                                                            |
| A `oneOf` or an `anyOf` of strings, numbers, booleans and lists of them | The union of the members: `binary() \| integer()`                                                                |
| A `oneOf` or an `anyOf` whose `mapping` names each member               | The union of the members: `cat_model:t() \| dog_model:t()`                                                       |
| Any other `oneOf` or `anyOf`                                            | `json:decode_value()`                                                                                            |
| A `$ref`                                                                | The type of the model's module: `address_model:t()`                                                              |
| `nullable`                                                              | `\| null` after the type                                                                                         |
| A description                                                           | `-moduledoc` for the module, `-doc` above the type, and a comment above a property                               |

`additionalProperties: true` and `additionalProperties: {}` mean the same and
give the same output: `binary() => json:decode_value()`.

Each model is a module in a file of its own (`order_model.erl`), and every file
is in one folder. Each module has three functions:

- `decode/1` reads JSON text into a value of `t()`.
- `encode/1` writes a value of `t()` as JSON text (as `iodata()`).
- `from_json/1` reads a value that `json:decode/1` gave into a value of `t()`. A
  model calls it for a property that refers to another model.

The parser makes each inline object, each inline union, and each inline enum
with two values or more a component. Its name comes from its place in the
document. Thus each of them is a model with a module of its own. The property
`gift` of `Order` is `order_properties_gift_model`, and the body of
`PATCH /pets/{petId}` is `patch_api_pets_pet_id_body_model`.

### Keys are the names of the document

The key of a property is the atom of its name in the document:
`shippingAddress`, and not `shipping_address`. A name that is not a plain atom
has quotes (`'in-progress'`, `'end'`). So `json:encode/1` writes a value of
`t()` as it is, and `encode/1` needs no code for each model.

### Atoms come from the document only

`json:decode/1` gives the keys and the strings of JSON as binaries.
`from_json/1` has a clause for each property and for each value of an enum, with
the atom written out:

```erlang
(<<"status">>, Value, Map) ->
    Map#{status => order_status_model:from_json(Value)};
```

So JSON from outside never makes a new atom, and cannot fill the atom table.

### What `from_json/1` does with a key or a value it does not know

- The value does not have a key that is no property. An object with
  `additionalProperties` keeps it, with its binary key.
- A value that an enum does not have stays a binary. An API can add a value to
  an enum, and your code still reads the response:

  ```erlang
  from_json(Json) ->
      case Json of
          <<"pending">> ->
              pending;
          <<"shipped">> ->
              shipped;
          _ ->
              Json
      end.
  ```

- A value of an enum is an atom only when that is safe. The values `"true"`,
  `"false"` and `"null"` stay binaries. `json:encode/1` writes the atoms `true`,
  `false` and `null` as JSON of another type. A value of more than 255
  characters stays a binary, because an atom cannot hold it.

### What `from_json/1` checks

`from_json/1` fails with an error for JSON that is not a value of `t()` in one
of these ways. `@skmtc/gen-erlang-httpc` gives each of them as
`{error, {invalid_response, Body}}`.

- A required property that the JSON does not have (`badmatch`). The map that the
  fold gives must have each required key:

  ```erlang
  from_json(Json) ->
      #{id := _, status := _, items := _} = maps:fold(…).
  ```

- JSON of another shape, such as a list where the schema has an object
  (`badmap`, `function_clause`).
- A value of a `discriminator` that its `mapping` does not have (`case_clause`).

### A union with a discriminator

When the `discriminator` of a `oneOf` or an `anyOf` has a `mapping` that names
each member, the document says which value is which member. `from_json/1` reads
each value with the function of its member, so the value has atom keys, as the
member has:

```erlang
-type t() :: cat_model:t() | dog_model:t().

from_json(Json) ->
    case Json of
        #{<<"kind">> := <<"cat">>} ->
            cat_model:from_json(Json);
        #{<<"kind">> := <<"dog">>} ->
            dog_model:from_json(Json)
    end.
```

A `mapping` names a member by its pointer (`#/components/schemas/Cat`) or by its
name (`Cat`).

### The module names

A model named `OrderStatus` is the module `order_status_model`. Erlang has one
space of module names for every application and for OTP itself. The suffix keeps
a model named `Lists`, `File` or `User` apart from the modules `lists`, `file`
and `user`. To give the modules the prefix of your application in place of the
suffix, clone the generator and change `toIdentifierName` in `src/base.ts`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator shows its output
for the same two models, `Cake` and `Order`, so you can compare generators.

The files below are the output as the generator writes it, with no
formatter. Skmtc does not format code: your project's formatter does.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`orders/src/cake_model.erl`:

```erlang
%% Code generated by Skmtc. DO NOT EDIT.
-module(cake_model).
-moduledoc "A cake that the shop sells.".

-export([
    decode/1,
    encode/1,
    from_json/1
]).
-export_type([t/0]).

-doc "A cake that the shop sells.".
-type t() :: #{
    id => binary(),
    name := binary(),
    %% The stock number of the cake.
    sku => binary(),
    flavor := flavor_model:t(),
    price := money_model:t(),
    layers := integer(),
    vegan => boolean(),
    rating => number(),
    tags => [binary()],
    decoration => decoration_model:t(),
    nutrition => cake_properties_nutrition_model:t(),
    %% Notes for the bakers. The shop does not send them back.
    recipeNotes => binary(),
    %% Use `tags`.
    shape => binary(),
    retiredAt => binary() | null,
    createdAt => binary()
}.

-doc "Reads a value of `t()` from JSON text.".
-spec decode(Json) ->
    t()
when
    Json :: binary().
decode(Json) ->
    from_json(json:decode(Json)).

-doc "Writes a value of `t()` as JSON text.".
-spec encode(Value) ->
    iodata()
when
    Value :: t().
encode(Value) ->
    json:encode(Value).

-doc "Reads a value of `t()` from a value that `json:decode/1` gave.".
-spec from_json(Json) ->
    t()
when
    Json :: json:decode_value().
from_json(Json) ->
    #{name := _, flavor := _, price := _, layers := _} = maps:fold(
        fun
            (<<"id">>, Value, Map) ->
                Map#{id => Value};
            (<<"name">>, Value, Map) ->
                Map#{name => Value};
            (<<"sku">>, Value, Map) ->
                Map#{sku => Value};
            (<<"flavor">>, Value, Map) ->
                Map#{flavor => flavor_model:from_json(Value)};
            (<<"price">>, Value, Map) ->
                Map#{price => money_model:from_json(Value)};
            (<<"layers">>, Value, Map) ->
                Map#{layers => Value};
            (<<"vegan">>, Value, Map) ->
                Map#{vegan => Value};
            (<<"rating">>, Value, Map) ->
                Map#{rating => Value};
            (<<"tags">>, Value, Map) ->
                Map#{tags => Value};
            (<<"decoration">>, Value, Map) ->
                Map#{decoration => decoration_model:from_json(Value)};
            (<<"nutrition">>, Value, Map) ->
                Map#{nutrition => cake_properties_nutrition_model:from_json(Value)};
            (<<"recipeNotes">>, Value, Map) ->
                Map#{recipeNotes => Value};
            (<<"shape">>, Value, Map) ->
                Map#{shape => Value};
            (<<"retiredAt">>, Value, Map) ->
                Map#{retiredAt => Value};
            (<<"createdAt">>, Value, Map) ->
                Map#{createdAt => Value};
            (_, _, Map) ->
                Map
        end,
        #{},
        Json
    ).
```

`orders/src/order_model.erl`:

```erlang
%% Code generated by Skmtc. DO NOT EDIT.
-module(order_model).
-moduledoc "An order that the shop took.".

-export([
    decode/1,
    encode/1,
    from_json/1
]).
-export_type([t/0]).

-doc "An order that the shop took.".
-type t() :: #{
    id => binary(),
    customer := customer_model:t(),
    items := [order_item_model:t()],
    status := order_status_model:t(),
    priority => priority_model:t(),
    total := money_model:t(),
    delivery := order_properties_delivery_model:t(),
    giftWrap => boolean(),
    notes => binary() | null,
    placedAt := binary()
}.

-doc "Reads a value of `t()` from JSON text.".
-spec decode(Json) ->
    t()
when
    Json :: binary().
decode(Json) ->
    from_json(json:decode(Json)).

-doc "Writes a value of `t()` as JSON text.".
-spec encode(Value) ->
    iodata()
when
    Value :: t().
encode(Value) ->
    json:encode(Value).

-doc "Reads a value of `t()` from a value that `json:decode/1` gave.".
-spec from_json(Json) ->
    t()
when
    Json :: json:decode_value().
from_json(Json) ->
    #{customer := _, items := _, status := _, total := _, delivery := _, placedAt := _} = maps:fold(
        fun
            (<<"id">>, Value, Map) ->
                Map#{id => Value};
            (<<"customer">>, Value, Map) ->
                Map#{customer => customer_model:from_json(Value)};
            (<<"items">>, Value, Map) ->
                Map#{items => [order_item_model:from_json(Item1) || Item1 <- Value]};
            (<<"status">>, Value, Map) ->
                Map#{status => order_status_model:from_json(Value)};
            (<<"priority">>, Value, Map) ->
                Map#{priority => priority_model:from_json(Value)};
            (<<"total">>, Value, Map) ->
                Map#{total => money_model:from_json(Value)};
            (<<"delivery">>, Value, Map) ->
                Map#{delivery => order_properties_delivery_model:from_json(Value)};
            (<<"giftWrap">>, Value, Map) ->
                Map#{giftWrap => Value};
            (<<"notes">>, Value, Map) ->
                Map#{notes => Value};
            (<<"placedAt">>, Value, Map) ->
                Map#{placedAt => Value};
            (_, _, Map) ->
                Map
        end,
        #{},
        Json
    ).
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-erlang-json/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-erlang-json)
shows what this generator writes for each OpenAPI edge case.

## Limits

- `from_json/1` does not check the type of a string, a number or a boolean. It
  keeps a string where the schema has an integer. The type `t()` then says that
  the value is an integer. Check the value where you need it (`is_integer(Id)`).
- A `readOnly` or a `writeOnly` property is an optional key of the type. Also,
  `from_json/1` does not check that it is there. One type is for the request and
  the response.
- Some unions have a model or an enum as a member, and no `mapping` in their
  `discriminator`. Such a `oneOf` or `anyOf` is `json:decode_value()`: the value
  as `json:decode/1` gave it, with binary keys. The JSON does not say which
  member a value is. Read it with the `from_json/1` of the member you expect.
- The generator does not read a `discriminator` with no `mapping`. The values of
  its members are then their names in the document, and many documents write
  other values there.
- Some unions have a `mapping` that does not name each member, or a member that
  is no `$ref`. The generator reads such a union as one with no `mapping`. By
  OpenAPI, a member that the `mapping` does not name has its name as its value.
  The generator does not read those values (see the item above).
- A string with a format is a `binary()`. Erlang has no type for a date or a
  UUID in its standard library: `calendar:rfc3339_to_system_time/1` reads a
  `date-time`.
- An `allOf` that keeps a `$ref` fails the run. The message names the setting
  that makes the parser merge it (`settings.parse.intersections`).
- Two models ask for one module when their names differ only in case or in
  signs. Examples: `Pet` and `pet`, `pet-id` and `pet_id`. The second gets a
  counter and a file of its own (`pet_model2` in `pet_model2.erl`), and the
  `DUPLICATE_NAME` warning of the run names both schemas. With
  `settings.generate.deduplicate` set to `"none"`, the run fails and names the
  two. A model whose name has no letter of ASCII is the module `x_model`. For
  another name, change the document, use an overlay, or change
  `toIdentifierName` in a clone.
- A property name of more than 255 characters fails the run: an atom cannot hold
  it.
- An integer `enum` has no clause for a value that it does not have. The type is
  `1 | 2 | 3`, and `from_json/1` keeps any integer as it is.

## For another generator

A generator that writes Erlang reads a schema through two classes of this
package. Each takes `{ context, destinationPath, schema,
fallbackName }`.

| Class              | For                                                                | What it gives                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ErlangJsonType`   | A schema that the generator only sends: parameters, a request body | The type: `pet_model:t()` for a `$ref`, or a type named `fallbackName` in the file at `destinationPath`                                                                    |
| `ErlangJsonReader` | A schema whose JSON the generator reads: a response                | `type`, as above, and `decoder`: `fun pet_model:from_json/1` for a `$ref`, or `fun <fallbackName>_from_json/1`, a function beside the type that the module does not export |

Two more exports are for a type with no name of its own:

- `toErlangJsonValue` is the router. It renders the type of a schema in its
  place, such as a path parameter in a spec: `integer()`.
- `ErlangJsonDecodeValue` renders `json:decode_value()`, for JSON that the
  document gives no schema.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-erlang-json` copies the source into your
project. The names are in `src/base.ts`. Each schema type is one class behind
the router in `src/ErlangJson.ts`. The class renders the type, and its `decoder`
renders the code that reads the value. The type and the three functions of a
model are in `src/ErlangJsonProjection.ts`.
