# @skmtc/gen-erlang-httpc

An Erlang SDK for an OpenAPI document, on `httpc` of the `inets` application of
OTP. It writes a module for each tag, with a typed function for each operation.
The output needs no package outside OTP, and targets Erlang/OTP 27 or later.

```erlang
Client = api_client:new(<<"https://api.example.com">>, #{
    headers => [{<<"authorization">>, <<"Bearer ", Token/binary>>}]
}),

{ok, Pets} = pets_api:get_api_pets(Client, #{limit => 10}),
{ok, Pet} = pets_api:get_api_pets_pet_id(Client, #{petId => 7}).
```

Its style follows `erlef/oidcc`, a hand-written Erlang client on `httpc` and the
`json` module.

## Set up a project

1. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. This step is
   required. The name of an Erlang file is the name of its module, so a file
   cannot be `pets_api.generated.erl`. With the default suffix the run fails,
   and the message names the setting.
2. Point `basePath` at the `src` folder of your Erlang application.
3. Copy `base-files/api_client.erl` into that folder. It holds the client:
   `new/1`, `new/2`, `request/2`, `request/3` and the error type. This code is
   the same for every document, so the generator does not write it. Add retries,
   logging and other authentication there.
4. Add `inets` to the `applications` of your `.app.src` file, and `ssl` for an
   `https` URL. `httpc` needs them to be started.

## What it writes

```erlang
-module(pets_api).
-moduledoc "Everything about your pets.".

-export([get_api_pets_pet_id/2]).
-export_type([get_api_pets_pet_id_params/0]).

-type get_api_pets_pet_id_params() :: #{
    petId := integer()
}.

-doc "Find a pet by its id.\n\nGET /pets/{petId}".
-spec get_api_pets_pet_id(Client, Params) ->
    {ok, pet_model:t()} | {error, api_client:error()}
when
    Client :: api_client:client(),
    Params :: get_api_pets_pet_id_params().
get_api_pets_pet_id(Client, Params) ->
    Request = #{
        method => get,
        path => <<"/pets/{petId}">>,
        path_params => [{<<"petId">>, maps:get(petId, Params)}],
        query => [],
        headers => [],
        body => none
    },
    api_client:request(Client, Request, fun pet_model:from_json/1).
```

| Part of the document                                      | Erlang                                                                                                                                                                                                                       |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation                             | A service: the module `pets_api`, in `pets_api.erl`. An operation with no tag is in `default_api`                                                                                                                            |
| The description of the tag                                | The `-moduledoc` of the module                                                                                                                                                                                               |
| An operation                                              | A function of that module, named from its method and path                                                                                                                                                                    |
| The client                                                | The first argument of each function: `Client`                                                                                                                                                                                |
| The path parameters, the query parameters and the headers | One map, `Params`, with the name of each parameter as an atom key: `#{petId => 7, 'X-Request-Id' => <<"r1">>}`. A path parameter is a key that the map must have (`:=`). An operation with no parameter has no such argument |
| A request body                                            | The argument `Body`, after `Params`                                                                                                                                                                                          |
| The success response                                      | `{ok, Value}`. A response with no body gives `ok`                                                                                                                                                                            |
| Any other response                                        | `{error, Reason}`: see "Errors"                                                                                                                                                                                              |

Each type comes from `@skmtc/gen-erlang-json`, which this generator installs
with it:

- A schema with a name (a `$ref`) is the type of its model: `pet_model:t()`. The
  model reads the response: `fun pet_model:from_json/1`.
- A schema with no name is a type of the service module:
  `get_api_pets_params()`, `create_api_pets_body()`, `get_api_pets_response()`.
  The module exports each of them. A response with no name also has a function
  that reads it, `get_api_pets_response_from_json/1`, which the module does not
  export.

The keys of `Params` are the names of the document (`petId`, `'X-Request-Id'`),
as the keys of a model are.

### The text of a value in a request

| Value                                         | In a path, a query or a header                                       |
| --------------------------------------------- | -------------------------------------------------------------------- |
| A binary                                      | The text itself. It is percent-encoded in a path and in a query      |
| An atom (a value of an enum, `true`, `false`) | Its text                                                             |
| An integer or a float                         | Its shortest text: `10`, `0.5`                                       |
| An array in the query                         | One parameter for each item: `tags=a&tags=b`                         |
| An array in a path or a header                | The items with commas between them: `a,b`                            |
| A map                                         | None. The call stops with the error `{unsupported_parameter, Value}` |

A query parameter or a header that the map does not have is not sent. A path
parameter that the map does not have stops the call with the error
`{badkey, Name}`: the path has no place for it.

The body is sent as JSON, with the media type that the document gives it.

## The client

| Call                                          | What it does                                                                                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api_client:new(BaseUrl)`                     | Makes a client. It is a map, so many processes can use it                                                                                                                 |
| `api_client:new(BaseUrl, Options)`            | Makes a client with `headers`, which are sent with each request, and `http_options`, which are the `HttpOptions` of `httpc:request/4` (`{timeout, 5000}`, `{ssl, [...]}`) |
| `api_client:request(Client, Request)`         | Sends a request and reads no body                                                                                                                                         |
| `api_client:request(Client, Request, Decode)` | Sends a request, and gives the JSON of the response to `Decode`                                                                                                           |

## Errors

A function gives `{error, Reason}` when it has no value to give. It does not
raise for an answer of the server. `Reason` has the type `api_client:error()`:

```erlang
case pets_api:get_api_pets_pet_id(Client, #{petId => 7}) of
    {ok, Pet} ->
        Pet;
    {error, {http_error, 404, _Body}} ->
        not_found;
    {error, Reason} ->
        error(Reason)
end.
```

| Reason                       | When                                                                                                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{http_error, Status, Body}` | The status of the response is outside 200 to 299. `Body` is the JSON of the response (as `json:decode/1` gives it) when it is JSON, and its bytes when it is not |
| `{transport_error, Reason}`  | No response came. `Reason` is what `httpc` gives                                                                                                                 |
| `{invalid_json, Body}`       | The body of the response is not JSON                                                                                                                             |
| `{invalid_response, Body}`   | The body of the response is JSON, and it does not have the shape of its schema: a list where the schema has an object                                            |

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no function.
- A parameter that is an object, or an array of objects, has no form in a
  request: the client stops the call with `{unsupported_parameter,
  Value}`
  when you give it one. The form of an object there depends on its `style`,
  which the client does not write.
- The `style` and `explode` of a parameter are not read. An array has the form
  that is the default of OpenAPI for its place.
- A cookie parameter is not sent.
- Two parameters of one name in two places (a path parameter `id` and a query
  parameter `id`) are one key of `Params`, so both get one value.
- A body that the document says can be absent is still an argument of the
  function.
- A response is read by `@skmtc/gen-erlang-json`, which does not check that a
  required property is there. See the limits of that package.
- The name of a module is one name in the whole Erlang system. A service has the
  suffix `_api`, and a model of `@skmtc/gen-erlang-json` has the suffix
  `_model`. A tag named `api_client` gives `api_client_api`.
- Two operations that give one function name fail the run:
  `Registered definition mismatch`. The paths `/orders` and `/orders.` give one
  name, and so do `/pets/{pet_id}` and `/pets/{petID}`. Give one of the two
  paths another name in the document or with an overlay, or change the name in a
  clone of the generator (`src/base.ts`).
- A function name comes from the method and the path (`get_api_pets_pet_id`).
  Clone the generator and change `toIdentifierName` in `src/base.ts` to use
  other names.
- The output is not formatted, and a function with many query parameters has a
  long line. Run `erlfmt` on it if your project uses it.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-erlang-httpc` copies the source into your
project. The names are in `src/base.ts`. Each part of a function is one class:
the function in `src/ServiceFunction.ts`, the request in `src/Request.ts`, the
response in `src/Response.ts`, and the `-moduledoc` of a service in
`src/ServiceModule.ts`.
