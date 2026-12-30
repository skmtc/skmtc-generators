# @skmtc/gen-ruby-faraday

A Ruby SDK for an OpenAPI document, on
[Faraday 2](https://lostisland.github.io/faraday/). It has a client, a service
for each tag, and a method for each operation. The output targets Ruby 3.2 or
later, and needs the `faraday` gem.

```ruby
client = PetStore::Client.new(base_url: "https://api.example.com", token: token)

pets = client.pets.get_api_pets(limit: 10)
pet = client.pets.get_api_pets_pet_id(pet_id: 7)
new_pet = client.pets.create_api_pets(body: PetStore::Models::NewPet.new(name: "Rex"))
```

## What it writes

```ruby
module PetStore
  module Models
    autoload :Pet, ::File.expand_path("models/pet.generated.rb", __dir__)
  end

  autoload :Service, ::File.expand_path("client.rb", __dir__)

  # Everything about your pets.
  class PetsService < Service
    # Find a pet by its id.
    #
    # GET /pets/{petId}
    #
    # @param pet_id [Integer]
    # @return [Models::Pet]
    def get_api_pets_pet_id(pet_id:)
      response = @client.request(
        method: :get,
        path: "pets/#{escape(pet_id)}"
      )

      Models::Pet.from_hash(response)
    end
  end
end
```

| Part of the document           | Ruby                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation  | A service: `pets_service.generated.rb` with `class PetsService`                                                         |
| An operation with no tag       | The service `DefaultService`, which `client.default` gives                                                              |
| An operation                   | A method of the service, with a name from its method and path                                                           |
| A parameter                    | A keyword of the method: a path parameter, a query parameter and a header. The method escapes a path parameter          |
| A request body                 | The keyword `body`                                                                                                      |
| A parameter that can be absent | A keyword with the default `nil`, after those that the caller must give. The client does not send a value that is `nil` |
| The success response           | The value that the method returns. A response with no body gives `nil`                                                  |
| Each service                   | A method of `Services` in `services.generated.rb`, which the client includes: `client.pets`                             |

Each model comes from `@skmtc/gen-ruby-data`, which this generator installs with
it. The models are in the module `Models`, in the folder `models`. A method
sends the `as_json` of a body, and reads a response with `from_hash`.

The style follows `workos/workos-ruby`. The skill `skmtc-lang-ruby` lists what
this SDK copies from it, and where it differs.

### The body is one keyword

A method takes the body as one keyword, `body:`, and not as one keyword for each
field of the body. This is on purpose, and it differs from `workos/workos-ruby`:

- One keyword serves a body that is an object, an array or a `$ref`.
- A field of the body cannot clash with a parameter of the same name.

```ruby
client.pets.create_api_pets(body: PetStore::Models::NewPet.new(name: "Rex"))
```

A member of the model that can be absent and can be `null` has the default
`OMIT`. Give `nil` to send `null`, which clears the value:

```ruby
client.pets.patch_api_pets_pet_id(pet_id: 7, body: PetStore::Models::PetPatch.new(note: nil))
# {"note": null}
```

### The text of a value in a request

| Value                          | In a path, a query or a header                                       |
| ------------------------------ | -------------------------------------------------------------------- |
| A `Time` (`date-time`)         | ISO 8601, with six digits of a second: `2024-05-01T10:00:00.000000Z` |
| A `Date` (`date`)              | ISO 8601: `2024-05-01`                                               |
| An array in the query          | One parameter for each item: `tags=a&tags=b`                         |
| An array in a path or a header | The items with commas between them: `a,b`                            |
| Any other value                | Its `to_s`                                                           |

A path parameter that is empty, `.` or `..` raises an `ArgumentError`. The
client then sends no request: a server can read such a path as another resource.

The client does not send a body that is `nil`, and the request then has no
`Content-Type`. A body of a JSON media type other than `application/json` has
its own `Content-Type`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `get_api_cakes` and `create_api_orders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `pet_store/cakes_service.generated.rb`:

```ruby
    def get_api_cakes(flavor: nil, vegan: nil, tags: nil, limit: nil, cursor: nil, x_request_id: nil)
      response = @client.request(
        method: :get,
        path: "cakes",
        query: {
          "flavor" => flavor,
          "vegan" => vegan,
          "tags" => tags,
          "limit" => limit,
          "cursor" => cursor
        },
        headers: {
          "X-Request-Id" => x_request_id
        }
      )

      Models::CakePage.from_hash(response)
    end
```

From `pet_store/orders_service.generated.rb`:

```ruby
    def create_api_orders(body:)
      response = @client.request(
        method: :post,
        path: "orders",
        body: body.as_json
      )

      Models::Order.from_hash(response)
    end
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-ruby-faraday/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-ruby-faraday)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your Ruby module. The module gets the name
   of that folder: `./lib/pet_store` gives `module PetStore`.
2. Copy `base-files/client.rb` and `base-files/omit.rb` into that folder. In
   each file, change the `module Api` line to the name of your module.
   - `client.rb` holds the client, the base class of each service, and the
     errors. Add retries and other authentication there.
   - `omit.rb` holds `OMIT`, which the models of `@skmtc/gen-ruby-data` read.
   - This code is the same for every document, so the generator does not write
     it.
3. Add `faraday` (2.0 or later) to your `Gemfile`.
4. Load the client: `require_relative "pet_store/client"`. It is the one file
   that a program loads. Ruby loads each other file the first time that the code
   reads its class.
5. Skmtc has no formatter for Ruby. To format the output, run your formatter on
   it after `skmtc generate`, for example `rubocop -A`.

`client.rb` names two generated files: `services.generated.rb` and
`models.generated.rb`. If your project sets `settings.generatedSuffix`, change
the two names in `client.rb` to match.

## The client

| Call                                                      | What it does                                                                                                           |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `Client.new(base_url:, token: nil, headers: {})`          | Makes a client, with one Faraday connection                                                                            |
| `token:`                                                  | Sends `Authorization: Bearer <token>`                                                                                  |
| `headers:`                                                | Sends each header with each request, such as an API key. A value for `Accept` replaces the default, `application/json` |
| The block of `Client.new`                                 | Gets the Faraday connection: add middleware, set a timeout or choose the adapter                                       |
| `client.request(method:, path:, query:, headers:, body:)` | Sends one request, and returns the JSON value of the response. Each generated method calls it                          |

```ruby
client = PetStore::Client.new(base_url: "https://api.example.com") do |faraday|
  faraday.options.timeout = 10
  faraday.response :logger
end
```

## Errors

Every error of a response or of the connection is a `PetStore::Error`, which is
a `StandardError`. No class of Faraday reaches the caller.

There is one error of another class. A path parameter that is empty, `.` or `..`
raises an `ArgumentError` before any request. A `rescue PetStore::Error` does
not catch it.

```ruby
begin
  client.pets.get_api_pets_pet_id(pet_id: 7)
rescue PetStore::NotFoundError
  nil
rescue PetStore::APIError => error
  error.status   # 500
  error.body     # the JSON value of the response, or its text
  error.headers
end
```

| Error                      | When                                                                           |
| -------------------------- | ------------------------------------------------------------------------------ |
| `APIError`                 | A response with a status outside 200 to 299. Each class below is an `APIError` |
| `BadRequestError`          | 400                                                                            |
| `AuthenticationError`      | 401                                                                            |
| `PermissionDeniedError`    | 403                                                                            |
| `NotFoundError`            | 404                                                                            |
| `ConflictError`            | 409                                                                            |
| `UnprocessableEntityError` | 422                                                                            |
| `RateLimitError`           | 429                                                                            |
| `InternalServerError`      | 500 to 599                                                                     |
| `APIConnectionError`       | The request got no response. The error of Faraday is its `cause`               |

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no method.
- An operation gets no method when a parameter is an object, or an array of
  objects. This is so in the path, in the query and in a header. The form of an
  object there depends on its `style`, which the client does not write.
- An operation whose path has a `{name}` that it does not declare as a parameter
  gets no method.
- The client does not read the `style` and `explode` of a parameter. An array
  has the form that is the default of OpenAPI for its place.
- A method returns the value of the response only. It does not give the status
  and the headers of a response that is not an error.
- A server can send an empty body where the document declares a model. The
  method then raises a `NoMethodError` on `nil`, in `from_hash`.
- A required body that can be `null` and is `nil` gives a request with no body.
- A required body of a model that is `nil` raises a `NoMethodError`, because the
  method calls `as_json` on it.
- A number in a path or a query has the text that Ruby gives it. A large `Float`
  has an exponent (`1.0e+16`).
- Each parameter is a local variable of its method. Two parameters that give one
  Ruby name get a number (`id`, `id2`). So does a parameter with a name that a
  method reads (`body`, `response`, `escape`).
- A tag can have the name of a member of the client (`request`, `connection`).
  It can also have the name of a method of every Ruby object (`class`, `send`).
  Its accessor gets the suffix `_api`: `client.request_api`.
- Two tags that give one accessor both get a service, and the second accessor
  gets a number (`request_api2`).
- Two tags that give one class (`v 1` and `v1` both give `V1Service`) share one
  service. Its accessor is that of the first one that the run generates (`v_1`).
- A model can have the name of a service (`PetsService`). Each keeps its name:
  the model is `Models::PetsService`.
- The parser makes an inline body or response a component. Its name comes from
  the method and the path: the body of `POST /pets` is `CreateApiPetsBody`, and
  the response of `GET /store/inventory` is `GetApiStoreInventoryResponse`. It
  is a model in the module `Models`, as each other component is. When a
  component has that name, the inline schema gets a number:
  `CreateApiPetsBody2`.
- A method name comes from the method and the path (`get_api_pets_pet_id`), in
  snake case. Two paths of one service can differ only in what snake case
  removes. They give one name. Both get a method, the second one has a number
  (`get_api_orders2`), and the run gives a `DUPLICATE_NAME` warning. Examples
  are `/orders` beside `/orders.` or `/orders/`, `{envelope_id}` beside
  `{envelopeID}`, and `/application.changeStage` beside
  `/application.change_stage`. Such a document has the same path twice. To keep
  one method only, remove one of the two with an overlay.
- To use other method names, clone the generator and change `toIdentifierName`
  of `toServiceMethodBase` in `src/base.ts`.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-ruby-faraday` copies the source into your
project. The names of a service and of a method are in `src/base.ts`. Each part
of a method is one class:

- the request and its body are in `src/Request.ts`;
- the response is in `src/Response.ts`;
- the parameters are in `src/OperationParameters.ts` and
  `src/MethodSignature.ts`;
- the comment is in `src/MethodDocumentation.ts`.
