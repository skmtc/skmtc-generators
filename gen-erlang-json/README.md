# @skmtc/gen-erlang-json

An Erlang module for each schema of an OpenAPI document: the type of the schema,
and the functions that read and write it with the `json` module of OTP. The
output needs no package outside OTP, and targets Erlang/OTP 27 or later.

```erlang
-module(order_model).
-moduledoc "An order.".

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

Its style follows `erlef/oidcc`, a hand-written Erlang client on the same `json`
module: a type that names each field, an atom for a value of an enum, a binary
for a string, and one type `t()` in each module. A model is a map with atom
keys, and not a record.

## Set up a project

1. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. This step is
   required. Erlang reads the name of a file as the name of its module, and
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
| A `oneOf` or an `anyOf` of strings, numbers, booleans and lists of them | The union of the members: `binary() \| integer()`                                                                |
| Any other `oneOf` or `anyOf`                                            | `json:decode_value()`                                                                                            |
| A `$ref`                                                                | The type of the model's module: `address_model:t()`                                                              |
| `nullable`                                                              | `\| null` after the type                                                                                         |
| A description                                                           | `-moduledoc` for the module, `-doc` above the type, and a comment above a property                               |

Each model is a module in a file of its own (`order_model.erl`), and every file
is in one folder. Each module has three functions:

- `decode/1` reads JSON text into a value of `t()`.
- `encode/1` writes a value of `t()` as JSON text (as `iodata()`).
- `from_json/1` reads a value that `json:decode/1` gave into a value of `t()`. A
  model calls it for a property that refers to another model.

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

- A key that is no property is left out. An object with `additionalProperties`
  keeps it, with its binary key.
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
  `"false"` and `"null"` stay binaries, because `json:encode/1` writes the atoms
  `true`, `false` and `null` as JSON of another type. A value of more than 255
  characters stays a binary, because an atom cannot hold it.

### The module names

A model named `OrderStatus` is the module `order_status_model`. Erlang has one
space of module names for every application and for OTP itself, and the suffix
keeps a model named `Lists`, `File` or `User` apart from the modules `lists`,
`file` and `user`. To give the modules the prefix of your application in place
of the suffix, clone the generator and change `toIdentifierName` in
`src/base.ts`.

## Limits

- `from_json/1` does not check that a required property is there. A property
  that the JSON does not have is not in the map, and the type `t()` says that it
  is. Match on the key where you need it (`#{id := Id} = Order`).
- `from_json/1` fails with an error (`badmap`, `function_clause`) for JSON of
  another shape, such as a list where the schema has an object.
  `@skmtc/gen-erlang-httpc` gives that error as
  `{error, {invalid_response, Body}}`.
- A `oneOf` or an `anyOf` with a model or an enum as a member is
  `json:decode_value()`: the value as `json:decode/1` gave it, with binary keys.
  The JSON does not say which member a value is. Read it with the `from_json/1`
  of the member you expect. A `discriminator` is not read.
- A string with a format is a `binary()`. Erlang has no type for a date or a
  UUID in its standard library: `calendar:rfc3339_to_system_time/1` reads a
  `date-time`.
- An `allOf` that keeps a `$ref` fails the run, and the message names the
  setting that makes the parser merge it (`settings.parse.intersections`).
- Two models whose names differ only in case or in signs (`Pet` and `pet`,
  `pet-id` and `pet_id`) ask for one module. The run fails. The message names
  the module, and the `DUPLICATE_NAME` warning of the run names both schemas. A
  model whose name has no letter of ASCII is the module `x_model`. Give one of
  them another name in the document or with an overlay, or change
  `toIdentifierName` in a clone.
- A property name of more than 255 characters fails the run: an atom cannot hold
  it.
- An integer `enum` has no clause for a value that it does not have: the type is
  `1 | 2 | 3`, and any integer is read as it is.

## For another generator

A generator that writes Erlang reads a schema through two classes of this
package. Each takes `{ context, destinationPath, schema,
fallbackName }`.

| Class              | For                                                                | What it gives                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ErlangJsonType`   | A schema that the generator only sends: parameters, a request body | The type: `pet_model:t()` for a `$ref`, or a type named `fallbackName` in the file at `destinationPath`                                                                    |
| `ErlangJsonReader` | A schema whose JSON the generator reads: a response                | `type`, as above, and `decoder`: `fun pet_model:from_json/1` for a `$ref`, or `fun <fallbackName>_from_json/1`, a function beside the type that the module does not export |

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-erlang-json` copies the source into your
project. The names are in `src/base.ts`. Each schema type is one class behind
the router in `src/ErlangJson.ts`: the class renders the type, and its `decoder`
renders the code that reads the value. The type and the three functions of a
model are in `src/ErlangJsonProjection.ts`.
