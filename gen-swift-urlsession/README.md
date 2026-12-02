# @skmtc/gen-swift-urlsession

A Swift SDK for an OpenAPI document, on `URLSession` and `async`/`await`. Its
shape is that of a Swift SDK written by hand: a client that is a value, a
service for each tag, and a typed `async throws` method for each operation. The
output needs Foundation only, and targets Swift 5.9 or later.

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
| The first tag of an operation    | A service: `PetsService.swift` with `struct PetsService`, and the property `client.pets`                        |
| An operation                     | A method of the service, named from its method and path                                                         |
| A path parameter                 | A parameter of the method, which `path` puts in the place of `{name}`                                           |
| A query parameter, a header      | A parameter of the method. One that is not required is an optional with the default `nil`, and `nil` sends none |
| A request body                   | The parameter `body`. Required parameters come first, in the order path, query, header, body                    |
| The success response             | The result of the method. A response with no body gives a method with no result                                 |
| A response with another status   | The error `APIError`, which the method throws                                                                   |
| An inline object                 | A struct in the file of the service, named after the method: `GetApiStoreInventoryResponse`                     |
| The `description` of a parameter | A line `- Parameter limit: …` in the comment of the method                                                      |

Each type comes from `@skmtc/gen-swift-codable`, which this generator installs
with it.

### The text of a value in a request

| Value                                 | In a path, a query or a header                  |
| ------------------------------------- | ----------------------------------------------- |
| A string, an enum of strings          | The text, percent-encoded in a path and a query |
| A number, a boolean                   | As JSON writes it: `10`, `1.5`, `true`          |
| A `Date`                              | RFC 3339: `2024-05-01T10:00:00Z`                |
| A `Data` (the format `byte`)          | Base64                                          |
| A `oneOf` or an `anyOf` (`JSONValue`) | Its JSON. A JSON string has no quotes           |
| An object                             | Its JSON                                        |
| An array in the query                 | One parameter for each item: `tags=a&tags=b`    |
| An array in a path or a header        | The items with commas between them: `a,b`       |

A body is sent when it is not `nil`. A body of a JSON media type other than
`application/json` is sent with its own `Content-Type`.

## Set up a project

1. Point `basePath` at a folder of your Swift module, such as
   `./Sources/PetStore`.
2. Copy `base-files/APIClient.swift` into the module. It holds the client:
   `APIClient`, `APIRequest`, `APIError` and the JSON coders. This code is the
   same for every document, so the generator does not write it. Add retries,
   logging and other authentication there.
3. Copy the two files of `@skmtc/gen-swift-codable`'s `base-files/` into the
   module: `JSONValue.swift` and `Indirect.swift`.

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
| `urlRequest(for:)`                           | The `URLRequest` of an `APIRequest`, for a test or a log                                                        |
| `APIClient.encoder()`, `APIClient.decoder()` | The JSON coders. A `Date` is RFC 3339 text, with or without a fraction of a second when it is read              |

To stop a request, cancel the task that waits for it.

## Errors

A method throws the error of the `URLSession` when no response came, a
`DecodingError` when the body of the response is not the type of the document,
or an `APIError`:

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
- The `style` and `explode` of a parameter are not read. An array has the form
  that is the default of OpenAPI for its place. A parameter that is an object is
  sent as its JSON, in the path, in the query or in a header: change
  `APIRequest` in your copy of `APIClient.swift` for an API that reads another
  form.
- A `{name}` of a path that the operation does not declare as a parameter stays
  in the path as it is.
- A method has the result of the first success response. For an operation that
  also has a success response with no body (`200` beside `204`), the method
  throws a `DecodingError` for the empty one.
- Cookie parameters are not sent.
- Two parameters that give one Swift name get a number (`id`, `id2`). So does a
  parameter named `body`, `client` or `response`.
- Two paths of a document that give one method name fail the run with
  `Registered definition mismatch`: `/orders` and `/orders...`, or
  `/envelopes/{envelope_id}` and `/envelopes/{envelopeID}`. The message names
  both operations. Remove one of them with an overlay.
- A tag named as a member of the client (`session`, `headers`, `send`) gets a
  property with the suffix `API`: `client.sessionAPI`.
- An inline body, response or parameter is a struct or an enum in the file of
  the service, named after the method: `CreateApiPetsBody`,
  `GetApiPetsResponse`, `GetApiPetsStatus`.
- Every name is in one Swift module. A model named `APIClient`, `APIRequest`,
  `APIError` or `APIQueryItem`, or named as a service (`PetsService` beside the
  tag `pets`), is declared two times, and `swiftc` reports it. Give one of the
  two another name in the document or with an overlay, or change the name in a
  clone of the generator (`src/base.ts`).
- A method name comes from the method and the path (`getApiPetsPetId`). Clone
  the generator and change `toMethodName` in `src/base.ts` to use other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-swift-urlsession` copies the source into
your project. The names are in `src/base.ts`. The service and its property of
the client are in `src/Service.ts`, a method and its comment are in
`src/ServiceMethod.ts`, each parameter with its step of the request is in
`src/MethodParameters.ts`, and the statement that sends the request is in
`src/SendStatement.ts`.

The style of the output follows a hand-written SDK,
[MacPaw/OpenAI](https://github.com/MacPaw/OpenAI). The skill `skmtc-lang-swift`
lists its conventions, and where this generator differs from them.
