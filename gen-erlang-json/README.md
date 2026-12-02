# @skmtc/gen-erlang-json

An Erlang module for each schema of an OpenAPI document: the type of the schema,
and the functions that read and write it with the `json` module of the standard
library. The output needs no other application, and targets Erlang/OTP 27 or
later.

```erlang
-module(order_model).

-export([decode/1, encode/1, from_json/1]).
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

Its style follows hand-written Erlang clients: a map with atom keys for an
object, an atom for a value of an enum, a binary for a string, and one type
`t()` in each module.

## What it writes

| Schema                                              | Erlang                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| An object with properties                           | A map with an atom key for each property: `#{id := binary()}`                  |
| A property                                          | `:=` when it is required, `=>` when it can be absent                           |
| A string with an `enum`                             | An atom for each value: `pending \| shipped`                                   |
| A string, for each format                           | `binary()`                                                                     |
| An integer, for each format                         | `integer()`. With an `enum`, its values: `1 \| 2 \| 3`                         |
| A number, for each format                           | `number()`                                                                     |
| A boolean                                           | `boolean()`                                                                    |
| An array                                            | A list: `[order_item_model:t()]`                                               |
| An object with `additionalProperties`               | Binary keys: `#{binary() => integer()}`, after the properties when it has both |
| An object with no properties, a schema with no type | `#{binary() => json:decode_value()}`, `json:decode_value()`                    |
| A `oneOf` or an `anyOf`                             | `json:decode_value()`                                                          |
| A `$ref`                                            | The type of the model's module: `address_model:t()`                            |
| `nullable`                                          | `\| null` after the type                                                       |
| A description                                       | `-doc` above the type, and a comment above a property                          |

Each model is a module in a file of its own (`order_model.erl`), and every file
is in one folder. Each module has three functions:

- `decode/1` reads JSON text into a value of `t()`.
- `encode/1` writes a value of `t()` as JSON text (as `iodata()`).
- `from_json/1` reads a value that `json:decode/1` gave into a value of `t()`. A
  model calls it for a property that refers to another model.

### Atoms come from the document only

`json:decode/1` gives the keys and the strings of JSON as binaries.
`from_json/1` has a clause for each property and for each value of an enum, with
the atom written out:

```erlang
(<<"status">>, Value, Map) ->
    Map#{status => order_status_model:from_json(Value)};
```

So JSON from outside never makes a new atom, and cannot fill the atom table. The
atom of a key or of a value is the text itself (`'shippingAddress'`,
`'in-progress'`), so `json:encode/1` writes it back as the same text, and
`encode/1` needs no code for each model.

### What `from_json/1` does with a key or a value it does not know

- A key that is no property is left out. An object with `additionalProperties`
  keeps it, with its binary key.
- A property that the JSON does not have is not in the map. `decode/1` does not
  check that a required property is there: match on the key where you need it
  (`#{id := Id} = Order`).
- A value that an enum does not have fails with a `case_clause` error.

### The module names

A model named `OrderStatus` is the module `order_status_model`. Erlang has one
space of module names for every application and for OTP itself, and the suffix
keeps a model named `Lists`, `File` or `User` apart from the modules `lists`,
`file` and `user`. To give the modules the prefix of your application in place
of the suffix, clone the generator and change `toIdentifierName` in
`src/base.ts`.

## Set up a project

1. Point `basePath` at the `src` folder of your application.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. Erlang reads
   the name of a file as the name of its module, and `order_model.generated.erl`
   is not a module name. With the default suffix the run fails, and the message
   names the setting.
3. Set `settings.formatter` to `"erlfmt -w"`, if you use `erlfmt`. The generator
   does not wrap lines.

## Limits

- A `oneOf` or an `anyOf` is `json:decode_value()`: the value as `json:decode/1`
  gave it, with binary keys. The JSON does not say which member a value is. Read
  it with the `from_json/1` of the member you expect.
- A string with a format is a `binary()`. Erlang has no type for a date or a
  UUID in its standard library: `calendar:rfc3339_to_system_time/1` reads a
  `date-time`.
- A value of an enum named `true`, `false` or `null` is read as that atom, and
  `json:encode/1` writes it back as the JSON `true`, `false` or `null`, not as a
  string.
- An `allOf` that keeps a `$ref` fails the run, and the message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- A schema that another generator inserts as an inline model
  (`insertNormalizedModel`) gets a type only, in the module of that generator,
  and no `from_json/1`.
- Two models whose names differ only in case or in signs (`Pet` and `pet`,
  `pet-id` and `pet_id`) ask for one module. The run fails, and the message
  names both. A model whose name has no letter of ASCII is the module `x_model`.
  Give one of them another name in the document or with an overlay, or change
  `toIdentifierName` in a clone.
- An atom has at most 255 characters. The Erlang compiler refuses a property
  name or a value of an enum that is longer.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-erlang-json` copies the source into your
project. The names are in `src/base.ts`. The type of each schema type is one
class behind the router in `src/ErlangJson.ts`, and the code that reads it is
one class behind the router in `src/ErlangJsonDecoder.ts`. The module that each
model gets is the template of `src/ErlangJsonProjection.ts`.
