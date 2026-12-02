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

| Part of the document           | Ruby                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| The first tag of an operation  | A service: `pets_service.generated.rb` with `class PetsService`                                                    |
| An operation                   | A method of the service, named from its method and path                                                            |
| A parameter                    | A keyword of the method: a path parameter, a query parameter and a header. A path parameter is escaped in the path |
| A request body                 | The keyword `body`                                                                                                 |
| A parameter that can be absent | A keyword with the default `nil`, after those that the caller must give. A `nil` is not sent                       |
| The success response           | The value that the method returns. A response with no body gives `nil`                                             |
| Each service                   | A method of `Services` in `services.generated.rb`, which the client includes: `client.pets`                        |

Each model comes from `@skmtc/gen-ruby-data`, which this generator installs with
it. The models are in the module `Models`, in the folder `models`. A body is
sent as its `as_json`, and a response is read with `from_hash`.

The style follows `workos/workos-ruby`. The skill `skmtc-lang-ruby` lists what
is copied from it, and where this SDK differs.

### The text of a value in a request

| Value                                        | In a path, a query or a header               |
| -------------------------------------------- | -------------------------------------------- |
| A `Time` (`date-time`) and a `Date` (`date`) | ISO 8601: `2024-05-01T10:00:00Z`             |
| An array in the query                        | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header               | The items with commas between them: `a,b`    |
| Any other value                              | Its `to_s`                                   |

A path parameter that is empty, `.` or `..` raises an `ArgumentError`, and no
request is sent: a server can read such a path as another resource.

A body that is `nil` is not sent, and the request then has no `Content-Type`. A
body of a JSON media type other than `application/json` is sent with its own
`Content-Type`.

## Set up a project

1. Point `basePath` at the folder of your Ruby module. The module gets the name
   of that folder: `./lib/pet_store` gives `module PetStore`.
2. Copy `base-files/client.rb` into that folder, and change its `module Api`
   line to the name of your module. It holds the client, the class that each
   service is made from, and the errors. This code is the same for every
   document, so the generator does not write it. Add retries, logging and other
   authentication there.
3. Add `faraday` (2.0 or later) to your `Gemfile`.
4. Require the client: `require_relative "pet_store/client"`. It is the one file
   that a program loads. Each other file is loaded the first time that the code
   reads its class.
5. To format the output, set `settings.formatter` in `skmtc.config.json`, for
   example to `"rubocop -A"`.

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

Every error that the SDK raises is a `PetStore::Error`, which is a
`StandardError`. No class of Faraday reaches the caller.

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
- An operation with a parameter that is an object, or an array of objects, gets
  no method: in the path, in the query or in a header. The form of an object
  there depends on its `style`, which the client does not write.
- An operation whose path has a `{name}` that it does not declare as a parameter
  gets no method.
- The `style` and `explode` of a parameter are not read. An array has the form
  that is the default of OpenAPI for its place.
- A method returns the value of the response only. The status and the headers of
  a response that is not an error are not given.
- A response with a body that the document declares, and that the server sends
  empty, gives a `NoMethodError` on `nil` where the value is read.
- A body is one keyword, `body:`. Its fields are not keywords of the method.
- A required body that is `nil` is not sent, also when its schema says
  `nullable`.
- A number in a path or a query is written as Ruby writes it: a large `Float`
  has an exponent (`1.0e+16`).
- Each parameter is a local variable of its method. Two parameters that give one
  Ruby name get a number (`id`, `id2`). So does a parameter named as a name that
  a method reads (`body`, `response`, `escape`).
- A tag named as a member of the client or as a method of every Ruby object
  (`request`, `connection`, `class`, `send`) gets an accessor with the suffix
  `_api`: `client.request_api`. Two tags that give one accessor both get a
  service, and the second accessor gets a number (`request_api2`).
- An inline body or response is a class in a file of its own, in `Models`.
  `@skmtc/gen-ruby-data` names it from its place in the document: see the limits
  in its README.
- A method name comes from the method and the path (`get_api_pets_pet_id`), in
  snake case. Two operations of one service whose paths differ only in what
  snake case removes give one name, and the run fails with
  `Registered definition mismatch`. Examples are `/orders` beside `/orders.` or
  `/orders/`, `{envelope_id}` beside `{envelopeID}`, and
  `/application.changeStage` beside `/application.change_stage`. Such a document
  has the same path twice. Remove one of the two with an overlay.
- To use other method names, clone the generator and change `toIdentifierName`
  in `src/ServiceMethod.ts`.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-ruby-faraday` copies the source into your
project. The names of a service are in `src/base.ts`. Each part of a method is
one class: the request and its body in `src/Request.ts`, the response in
`src/Response.ts`, the parameters in `src/OperationParameters.ts` and
`src/MethodSignature.ts`, and the comment in `src/MethodDocumentation.ts`.
