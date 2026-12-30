# @skmtc/gen-erlang-httpc

An Erlang SDK for an OpenAPI document, on `httpc` of the `inets` application of
OTP. It writes a module for each tag, with a typed function for each operation.
The output needs no package outside OTP, and targets Erlang/OTP 27 or later.

```erlang
Client = api_client:new(<<"https://api.example.com">>, #{
    headers => [{<<"authorization">>, <<"Bearer ", Token/binary>>}]
}),

{ok, Pets} = pets_api:get_api_pets(Client, #{limit => 10}),
{ok, Pet} = pets_api:get_api_pets_pet_id(Client, 7).
```

Its style follows `erlef/oidcc`, a hand-written Erlang client on `httpc` and the
`json` module.

## Set up a project

1. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. You must do
   this step. The name of an Erlang file is the name of its module, so a file
   cannot be `pets_api.generated.erl`. With the default suffix the run fails,
   and the message names the setting.
2. Point `basePath` at the `src` folder of your Erlang application.
3. Copy `base-files/api_client.erl` into that folder. It holds the client:
   `new/1`, `new/2`, `request/4` and the error type. This code is the same for
   every document, so the generator does not write it. Add retries, logging and
   other authentication there.
4. Add `inets` to the `applications` of your `.app.src` file, and `ssl` for an
   `https` URL. `httpc` needs your application to start them.

## What it writes

```erlang
-module(pets_api).
-moduledoc "Everything about your pets.".

-export([get_api_pets_pet_id/2]).

-doc "Find a pet by its id.\n\nGET /pets/{petId}".
-spec get_api_pets_pet_id(Client, PetId) ->
    {ok, pet_model:t()} | ok | {error, api_client:error(problem_model:t())}
when
    Client :: api_client:client(),
    PetId :: integer().
get_api_pets_pet_id(Client, PetId) ->
    Request = #{
        method => get,
        path => <<"/pets/{petId}">>,
        path_params => [{<<"petId">>, PetId}],
        query => [],
        headers => [],
        body => none
    },
    api_client:request(Client, Request, fun pet_model:from_json/1, fun problem_model:from_json/1).
```

| Part of the document                 | Erlang                                                                                                                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation        | A service: the module `pets_api`, in `pets_api.erl`. An operation with no tag is in `default_api`                                     |
| The description of the tag           | The `-moduledoc` of the module                                                                                                        |
| An operation                         | A function of that module, named from its method and path                                                                             |
| The client                           | The first argument of each function: `Client`                                                                                         |
| A path parameter                     | An argument of its own, after the client, with the name of the parameter as a variable: `petId` is `PetId`                            |
| A request body                       | The argument `Body`, after the path parameters                                                                                        |
| The query parameters and the headers | One map, `Opts`, the last argument: `#{limit => 10, 'X-Request-Id' => <<"r1">>}`. An operation with none of them has no such argument |
| The success response                 | `{ok, Value}`. A response with no body gives `ok`                                                                                     |
| Any other response                   | `{error, Reason}`: see "Errors"                                                                                                       |

Each type comes from `@skmtc/gen-erlang-json`, which this generator installs
with it:

- A schema with a name (a `$ref`) is the type of its model: `pet_model:t()`. The
  model reads the response: `fun pet_model:from_json/1`.
- The parser makes each inline object, union and enum a component, with a name
  from its place. Thus an inline body, response or error body is a model too:
  `patch_api_pets_pet_id_body_model:t()`.
- A schema with no name is a type of the service module. Such a schema is the
  map of the options, or an array or a scalar: `get_api_pets_opts()`,
  `get_api_pets_response()`. The module exports each of them. A response with no
  name also has a function that reads it, `get_api_pets_response_from_json/1`,
  which the module does not export.
- The spec of the function has the type of a path parameter, with no name of its
  own: `PetId :: integer()`.

### The options

The keys of `Opts` are the names of the document (`limit`, `'X-Request-Id'`), as
the keys of a model are.

- A required parameter (a query parameter or a header with `required: true`) is
  a key that the map must have (`:=`). Any other is a key that the map can have
  (`=>`).
- When the map has no required key, the service also has the function with one
  argument less. That function sends no option:

  ```erlang
  {ok, Pets} = pets_api:get_api_pets(Client),
  {ok, Pets} = pets_api:get_api_pets(Client, #{limit => 10}).
  ```

- The client does not send a query parameter or a header that the map does not
  have. This is also true for a required one: only the type of the map says that
  the key is there.

### The response

| Success response of the operation | What the function gives                                  |
| --------------------------------- | -------------------------------------------------------- |
| JSON with a schema                | `{ok, Value}`, with the type of the schema               |
| JSON with no schema               | `{ok, Value}`, with the value as `json:decode/1` gave it |
| No body                           | `ok`                                                     |

The success response is the one of the lowest `2xx` status of the operation.

A `2xx` answer with an empty body gives `ok`, also when the document gives the
status a body. Thus the type of each function that reads a body has `ok`:
`{ok, pet_model:t()} | ok | {error, api_client:error()}`.

### The text of a value in a request

| Value                                         | In a path, a query or a header                                       |
| --------------------------------------------- | -------------------------------------------------------------------- |
| A binary                                      | The text itself. It is percent-encoded in a path and in a query      |
| An atom (a value of an enum, `true`, `false`) | Its text                                                             |
| An integer or a float                         | Its shortest text: `10`, `0.5`                                       |
| An array in the query                         | One parameter for each item: `tags=a&tags=b`                         |
| An array in a path or a header                | The items with commas between them: `a,b`                            |
| A map                                         | None. The call stops with the error `{unsupported_parameter, Value}` |

The client sends the body as JSON, with the media type that the document gives
it.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a function from its
method and path: `get_api_cakes` and `create_api_orders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `petstore/src/cakes_api.erl`:

```erlang
get_api_cakes(Client, Opts) ->
    Request = #{
        method => get,
        path => <<"/cakes">>,
        path_params => [],
        query => [{<<"flavor">>, maps:get(flavor, Opts, undefined)}, {<<"vegan">>, maps:get(vegan, Opts, undefined)}, {<<"tags">>, maps:get(tags, Opts, undefined)}, {<<"limit">>, maps:get(limit, Opts, undefined)}, {<<"cursor">>, maps:get(cursor, Opts, undefined)}],
        headers => [{<<"X-Request-Id">>, maps:get('X-Request-Id', Opts, undefined)}],
        body => none
    },
    api_client:request(Client, Request, fun cake_page_model:from_json/1, fun problem_model:from_json/1).
```

From `petstore/src/orders_api.erl`:

```erlang
create_api_orders(Client, Body) ->
    Request = #{
        method => post,
        path => <<"/orders">>,
        path_params => [],
        query => [],
        headers => [],
        body => {<<"application/json">>, Body}
    },
    api_client:request(Client, Request, fun order_model:from_json/1, fun problem_model:from_json/1).
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-erlang-httpc/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-erlang-httpc)
shows what this generator writes for each OpenAPI edge case.

## The client

| Call                                                   | What it does                                                                                                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api_client:new(BaseUrl)`                              | Makes a client. It is a map, so many processes can use it                                                                                                                 |
| `api_client:new(BaseUrl, Options)`                     | Makes a client with `headers`, which are sent with each request, and `http_options`, which are the `HttpOptions` of `httpc:request/4` (`{timeout, 5000}`, `{ssl, [...]}`) |
| `api_client:request(Client, Request, Read, ReadError)` | Sends a request. `Read` makes the value from the JSON of a success, and `ReadError` makes the body of an error from its JSON. Each is a function, or `none`               |

## Errors

A function gives `{error, Reason}` when it has no value to give. It does not
raise for an answer of the server. `Reason` has the type `api_client:error()`,
or `api_client:error(ErrorBody)` when the document gives the body of an error a
schema:

```erlang
case pets_api:get_api_pets_pet_id(Client, 7) of
    {ok, Pet} ->
        Pet;
    {error, {http_error, 404, #{message := Message}}} ->
        {not_found, Message};
    {error, Reason} ->
        error(Reason)
end.
```

| Reason                       | When                                                                                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{http_error, Status, Body}` | The status of the response is outside 200 to 299. See "The body of an error"                                                                                            |
| `{transport_error, Reason}`  | No response came. `Reason` is what `httpc` gives                                                                                                                        |
| `{invalid_json, Body}`       | The body of the response is not JSON                                                                                                                                    |
| `{invalid_response, Body}`   | The body of the response is JSON, and it does not have the shape of its schema: it has no value for a required property, or it is a list where the schema has an object |

### The body of an error

The schema of the body of an error is the one of the `default` response of the
operation. With no `default`, it is the one of the first `4xx` or `5xx` status
of the document. The client reads the body of each error with that one schema.

| Body of the response                  | `Body` of `{http_error, Status, Body}`                                  |
| ------------------------------------- | ----------------------------------------------------------------------- |
| JSON that has the shape of the schema | A value of the type of the schema: `#{code => 404, message => <<"…">>}` |
| Any other JSON, or no schema          | The JSON as `json:decode/1` gave it, with binary keys                   |
| Not JSON                              | The bytes                                                               |

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no function.
- Each status from 200 to 299 is a success. The client reads its body with the
  schema of the success response. It does not look at which statuses the
  document has.
- The client reads the body of each error with one schema. An operation with a
  schema for `404` and another for `422` gives the second as JSON with binary
  keys.
- A parameter that is an object, or an array of objects, has no form in a
  request. The client stops the call with `{unsupported_parameter, Value}` when
  you give it one. The form of an object there depends on its `style`, which the
  client does not write.
- The generator does not read the `style` and `explode` of a parameter. An array
  has the form that is the default of OpenAPI for its place.
- The client does not send a cookie parameter.
- A path parameter named `client`, `body`, `opts` or `request` has the variable
  of another argument of the function. Give the parameter another name in the
  document or with an overlay, or change the variables in a clone
  (`src/base.ts`).
- A query parameter and a header of one name are one key of `Opts`, so both get
  one value.
- A body that the document says can be absent is still an argument of the
  function.
- `@skmtc/gen-erlang-json` reads a response, and it does not check the type of a
  string, a number or a boolean. See the limits of that package.
- The name of a module is one name in the whole Erlang system. A service has the
  suffix `_api`, and a model of `@skmtc/gen-erlang-json` has the suffix
  `_model`. A tag named `api_client` gives `api_client_api`.
- Two operations that give one function name both get a function. The second
  one has a number (`get_api_orders2`), and the run gives a `DUPLICATE_NAME`
  warning. The paths `/orders` and `/orders.` give one name, and so do
  `/pets/{pet_id}` and `/pets/{petID}`. To choose the names, give one of the two
  paths another name in the document or with an overlay. You can also change the
  name in a clone of the generator (`src/base.ts`).
- A function name comes from the method and the path (`get_api_pets_pet_id`).
  Clone the generator and change `toIdentifierName` in `src/base.ts` to use
  other names.
- No formatter runs on the output, and a function with many query parameters has
  a long line. Run `erlfmt` on it if your project uses it.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-erlang-httpc` copies the source into your
project. The names and the variables are in `src/base.ts`. Each part of a
function is one class. The function is in `src/ServiceFunction.ts`, and its
arguments are in `src/Arguments.ts`. The request is in `src/Request.ts`, and the
response is in `src/Response.ts`. The `-moduledoc` of a service is in
`src/ServiceModule.ts`.

What the document says about the responses of an operation is in
`src/OperationResponses.ts`.
