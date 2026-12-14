# @skmtc/gen-swift-urlsession

A Swift SDK for an OpenAPI document, on `URLSession` and `async`/`await`. It has
the shape of an SDK that a person writes. The client is a value. Each tag is a
service, and each operation is a typed `async throws` method. The output needs
Foundation only, and targets Swift 5.9 or later.

```swift
let client = APIClient(baseURL: URL(string: "https://api.example.com")!)
    .authorized(with: token)

let pets = try await client.pets.getApiPets(limit: 10)
let pet = try await client.pets.getApiPetsPetId(petId: 7)
```

## What it writes

```swift
/// Everything about your pets.
public struct PetsService: Sendable {
    let client: APIClient

    /// List the pets.
    ///
    /// GET /pets
    public func getApiPets(limit: Int? = nil, status: PetStatus? = nil, xRequestId: String? = nil) async throws -> [Pet] {
        try await client.send(
            APIRequest(method: "GET", path: "/pets")
                .query("limit", limit)
                .query("status", status)
                .header("X-Request-Id", xRequestId)
        )
    }
}

extension APIClient {
    /// Everything about your pets.
    public var pets: PetsService { PetsService(client: self) }
}
```

| Part of the document             | Swift                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation    | A service: `PetsService.generated.swift` with `struct PetsService`, and the property `client.pets`              |
| An operation                     | A method of the service, named from its method and path                                                         |
| A path parameter                 | A parameter of the method, which `path` puts in the place of `{name}`                                           |
| A query parameter, a header      | A parameter of the method. One that is not required is an optional with the default `nil`, and `nil` sends none |
| A request body                   | The parameter `body`. Required parameters come first, in the order path, query, header, body                    |
| The success response             | The result of the method. A response with no body gives a method with no result                                 |
| A response with another status   | The error `APIError`, which the method throws                                                                   |
| An inline object, union or enum  | A model in a file of its own, named after the method: `GetApiStoreInventoryResponse`                            |
| The `description` of a parameter | A line `- Parameter limit: …` in the comment of the method                                                      |
| An operation with `deprecated`   | `@available(*, deprecated, message: "Deprecated in the API document.")` above the method. The compiler then gives a warning where code calls it |
| An error response with a `$ref`  | A line `- Throws: …` in the comment of the method. It names the model of the body for each status: `` `ErrorBody` for 404 `` |

Each type comes from `@skmtc/gen-swift-codable`, which this generator installs
with it. The parser makes each inline object, union and enum of two values or
more of a method a component. Its name comes from the method and its place:

| Inline schema                       | Swift type                     |
| ----------------------------------- | ------------------------------ |
| The body of `POST /pets`            | `CreateApiPetsBody`            |
| The response of `GET /store/inventory` | `GetApiStoreInventoryResponse` |
| The parameter `filter` of `GET /search` | `GetApiSearchFilterParam`   |

gen-swift-codable renders each one as a model in a file of its own. An enum of
one value stays in place. gen-swift-codable declares it in the file of the
service, with the name of the method first: `GetApiPetsStatus`.

### The text of a value in a request

| Value                          | In a path, a query or a header                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| A string, an enum of strings   | The text, percent-encoded in a path and a query                                            |
| A number, a boolean            | As JSON writes it: `10`, `1.5`, `true`                                                     |
| A `Date`                       | RFC 3339: `2024-05-01T10:00:00Z`, or `2024-05-01T10:00:00.250Z` for a fraction of a second |
| A `Data` (the format `byte`)   | Base64                                                                                     |
| A `JSONValue`                  | Its JSON. A JSON string has no quotes                                                      |
| An object                      | Its JSON                                                                                   |
| An array in the query          | One parameter for each item: `tags=a&tags=b`                                               |
| An array in a path or a header | The items with commas between them: `a,b`. A path has each item percent-encoded            |

A body goes with the request when it is not `nil`. A body of a JSON media type
other than `application/json` has its own `Content-Type`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `getApiCakes` and `createApiOrders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `Sources/PetStore/CakesService.generated.swift`:

```swift
    public func getApiCakes(flavor: Flavor? = nil, vegan: Bool? = nil, tags: [String]? = nil, limit: Int? = nil, cursor: String? = nil, xRequestId: String? = nil) async throws -> CakePage {
        try await client.send(
            APIRequest(method: "GET", path: "/cakes")
                .query("flavor", flavor)
                .query("vegan", vegan)
                .query("tags", tags)
                .query("limit", limit)
                .query("cursor", cursor)
                .header("X-Request-Id", xRequestId)
        )
    }
```

From `Sources/PetStore/OrdersService.generated.swift`:

```swift
    public func createApiOrders(body: NewOrder) async throws -> Order {
        try await client.send(
            APIRequest(method: "POST", path: "/orders")
                .body(body)
        )
    }
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-swift-urlsession/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-swift-urlsession)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at a folder of your Swift module, such as
   `./Sources/PetStore`.
2. Copy `base-files/APIClient.swift` into the module. It holds the client:
   `APIClient`, `APIRequest` and `APIError`. This code is the same for every
   document, so the generator does not write it. Add retries, logs and other
   authentication there.
3. Copy the three files of `@skmtc/gen-swift-codable`'s `base-files/` into the
   module: `JSONValue.swift`, `JSONCoding.swift` and `Indirect.swift`.
   `JSONCoding.swift` holds the JSON coders of the models and of the client.

No formatter runs. To format the output, set `settings.formatter` in
`skmtc.config.json` to the command of your formatter, such as
`swift-format format --in-place`.

The client needs macOS 12, iOS 15, tvOS 15 or watchOS 8, or later: it calls
`URLSession.data(for:)` and `Date.ISO8601FormatStyle`. Set these platforms in
your `Package.swift`.

## The client

| Call                                         | What it does                                                                                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `APIClient(baseURL:session:headers:)`        | Makes a client. It is a value, and is safe to use from many tasks                                               |
| `session`                                    | The `URLSession`: a timeout, a proxy, a cache                                                                   |
| `headers`                                    | The headers of every request, such as an API key. A value for `Accept` replaces the default, `application/json` |
| `authorized(with:)`                          | A copy of the client that sends `Authorization: Bearer <token>`                                                 |
| `send(_:)`                                   | Sends an `APIRequest` and reads the JSON of the response. Each method calls it                                  |
| `data(for:)`                                 | Sends an `APIRequest` and gives the body of the response as `Data`. Use it for a response that the generator does not read, such as a download |
| `urlRequest(for:)`                           | The `URLRequest` of an `APIRequest`, for a test or a log                                                        |
| `APIClient.encoder()`, `APIClient.decoder()` | The JSON coders, from `JSONCoding`. A `Date` is RFC 3339 text, and keeps its fraction of a second               |

To stop a request, cancel the task that waits for it.

## Errors

A method can throw one of three errors:

- the error of the `URLSession`, when no response came;
- a `DecodingError`, when the body of the response is not the type of the
  document;
- an `APIError`.

```swift
do {
    let pet = try await client.pets.getApiPetsPetId(petId: 7)
} catch let error as APIError where error.statusCode == 404 {
    // error.body is the body of the response, as the API sent it.
    // try error.decode(Problem.self) reads it as a model.
}
```

An `APIError` reports a response with a status outside 200 to 299. It holds the
status, the body and the `HTTPURLResponse`.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no method.
- The generator does not read the `style` and `explode` of a parameter. An array
  has the default form of OpenAPI for its place. A parameter that is an object
  goes as its JSON, in the path, in the query or in a header. For an API that
  reads another form, change `APIRequest` in your copy of `APIClient.swift`.
- A path can have a `{name}` that the operation does not declare as a parameter.
  It stays in the path as it is.
- A method has the result of the first success response. An operation can also
  have a success response with no body (`200` beside `204`). The method then
  throws a `DecodingError` for the empty one.
- The client sends no cookie parameters.
- Two parameters that give one Swift name get a number (`id`, `id2`). So does a
  parameter named `body`, `client` or `response`.
- Two paths of a document can give one method name: `/orders` and `/orders...`,
  or `/envelopes/{envelope_id}` and `/envelopes/{envelopeID}`. The second
  method then gets a number (`getApiOrders2`), and the run gives a
  `DUPLICATE_NAME` warning that names both operations. To choose the names,
  remove one of them with an overlay.
- A tag named as a member of the client (`session`, `headers`, `send`) gets a
  property with the suffix `API`: `client.sessionAPI`.
- A service has the name of its tag and the suffix `Service`. A tag that ends in
  `Service` gets the suffix too: `EvaluationServiceService`. A document with
  such a tag often has a model of the same name.
- gen-swift-codable renders each component that the parser makes from an inline
  schema. This is also true for a schema of an operation that gets no method,
  such as the body of a multipart upload.
- A model can have the name of a service: a component `PetsService` beside the
  tag `pets`. The service then gets a number (`PetsService2`, and
  `client.pets` gives it), and the run gives a `DUPLICATE_NAME` warning. To
  choose the names, give one of the two another name in the document or with
  an overlay. You can also change `toServiceName` in a clone of the generator
  (`src/base.ts`).
- A method name comes from the method and the path (`getApiPetsPetId`). To use
  other names, clone the generator and change `toMethodName` in `src/base.ts`.
- A deprecated parameter gets no attribute.
- The generator does not read `servers`. A document can have many servers, a
  relative URL or a URL with variables. Give `baseURL` when you make the client.
- The comment of a method names the model of an error response only when its
  schema is a `$ref`. The parser gives an inline object a `$ref`. An inline
  array or scalar gets no model.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-swift-urlsession` copies the source into
your project.

| File                      | What it holds                                |
| ------------------------- | -------------------------------------------- |
| `src/base.ts`             | The names                                    |
| `src/Service.ts`          | The service and its property of the client   |
| `src/ServiceMethod.ts`    | A method, its comment and its attribute      |
| `src/MethodParameters.ts` | Each parameter, with its step of the request |
| `src/MethodErrors.ts`     | The line of the comment that names the model of each error response |
| `src/SendStatement.ts`    | The statement that sends the request         |

The style of the output follows a hand-written SDK,
[MacPaw/OpenAI](https://github.com/MacPaw/OpenAI). The skill `skmtc-lang-swift`
lists its conventions, and where this generator differs from them.
