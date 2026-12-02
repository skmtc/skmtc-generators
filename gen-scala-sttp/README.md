# @skmtc/gen-scala-sttp

A Scala 3 SDK for an OpenAPI document, on
[sttp client 4](https://sttp.softwaremill.com) and circe: a client, a
service for each tag, and a typed method for each operation. A method
gives an sttp request and sends nothing, so the SDK works with every
sttp backend: synchronous, `Future`, cats-effect or ZIO. The output
targets Scala 3.3 or later.

```scala
val client = Client(uri"https://api.example.com", List(Header.authorization("Bearer", token)))
val backend = DefaultSyncBackend()

val pets = client.pets.getApiPets(limit = Some(10)).send(backend).body // Either[ApiError, List[Pet]]
val pet = client.pets.getApiPetsPetId(7).send(backend).body            // Either[ApiError, Pet]
```

## What it writes

```scala
/** Everything about your pets. */
final class PetsService(client: Client):

  /** List the pets.
    *
    * GET /pets
    *
    * @param limit
    *   How many pets to return.
    */
  def getApiPets(
    limit: Option[Long] = None,
    status: Option[PetStatus] = None,
    xRequestId: Option[String] = None
  ): Request[Either[ApiError, List[Pet]]] =
    client
      .request(Method.GET, "/pets")
      .query("limit", limit)
      .query("status", status)
      .header("X-Request-Id", xRequestId)
      .as[List[Pet]]
```

| Part of the document | Scala |
|---|---|
| The first tag of an operation | A service: `PetsService.generated.scala` with `final class PetsService` |
| An operation | A method of the service, named from its method and path. Its comment has the summary, the method and path, and a `@param` line for each parameter that has a description |
| A path parameter | A parameter of the method, escaped in the path |
| A request body | The parameter `body` |
| A query parameter, a header | A parameter of the method |
| A parameter or a body that is not required | An `Option` with the default `None`, after the required parameters. `None` is not sent |
| The success response | The value of the request: `Request[Either[ApiError, Pet]]`. A response with no body gives `Unit` |
| An inline body, response or parameter (an object, an enum) | A case class or an enum in the file of the service, named from the method: `CreateApiPetsBody`, `GetApiPetsResponse`, `GetApiPetsSort` |
| Each service | A member of `Services` in `Services.generated.scala`, which the client extends: `client.pets` |

Each type comes from `@skmtc/gen-scala-circe`, which this generator
installs with it.

### Operations with no method

The hand-written client sends JSON and reads JSON. An operation with
another kind of body or of response, or with another HTTP method, gets
no method. The run does not fail for it. To see each one, read
`.skmtc/<project>/.settings/manifest.json` after a run: it is
`notSupported` under `results`, by its path and method.

```bash
jq '.results[][].generate["@skmtc/gen-scala-sttp"]
    | [paths(type == "string") as $p | select(getpath($p) == "notSupported") | $p[0:2]]' \
  .skmtc/<project>/.settings/manifest.json
```

### The text of a value in a request

A parameter is written as its JSON value with no quotes, from the circe
`Encoder` of its type.

| Value | In a path, a query or a header |
|---|---|
| An `OffsetDateTime` | ISO 8601: `2024-05-01T10:00:00Z` |
| An enum | Its value in the document: `sold` |
| A `oneOf` or an `anyOf` (`Json`) | Its JSON. A JSON string has no quotes |
| An object | Its JSON text: `{"name":"rex"}` |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter that is empty, `.` or `..` throws an
`IllegalArgumentException`, and no request is made: a server can read
such a path as another resource. Change `ApiRequest.path` in your
`Client.scala` for another rule.

A number has no exponent: `1000000`, and not `1.0E6`.

A body is sent with the `Content-Type` of the document: a JSON media
type other than `application/json` keeps its own. A body that is `None`
is not sent.

## Set up a project

1. Point `basePath` at the folder of your Scala package, for example
   `./src/main/scala/com/acme/petstore`. The package gets its name from
   the folders below `scala`.
2. Copy `base-files/Client.scala` into that folder, and change its
   `package api` line to the name of your package. It holds `Client`,
   `ApiRequest` and `ApiError`. This code is the same for every
   document, so the generator does not write it. Add other
   authentication, logging and retries there.
3. Add the libraries to your build:

   ```scala
   libraryDependencies ++= Seq(
     "com.softwaremill.sttp.client4" %% "core" % "4.0.13",
     "io.circe" %% "circe-core" % "0.14.14",
     "io.circe" %% "circe-parser" % "0.14.14"
   )
   ```

4. Set `settings.formatter` to `"scalafmt"` in `skmtc.config.json`.

## The client

| Call | What it does |
|---|---|
| `Client(baseUri, headers)` | Makes a client. `headers` are sent with each request: the place for a token or an API key. A client has no state, and many threads can use one |
| `client.request(method, path)` | Starts an `ApiRequest`. Each generated method calls it |
| `.path`, `.query`, `.header`, `.body` | Add a value to the request. Each gives a new `ApiRequest` |
| `.as[A]`, `.asUnit` | Give the sttp `Request`, with a response that is read as JSON or not read |

The result of a method is a plain sttp `Request`. So a timeout, a
header or a tag for one call is a method of sttp:
`client.pets.getApiPets().readTimeout(5.seconds).send(backend)`.

## Errors

The body of a response is an `Either`. Its `Left` is an `ApiError`:

```scala
client.pets.getApiPetsPetId(7).send(backend).body match
  case Right(pet)                                           => // the pet
  case Left(ApiError.Status(StatusCode.NotFound, body))     => // `body` is the body of the response, as the API sent it
  case Left(ApiError.Status(code, body))                    => // any other status outside 200 to 299
  case Left(ApiError.Decoding(body, error))                 => // a success with a body that is not the JSON of the model
```

An `ApiError` is an `Exception`, so code that throws can write
`.body.fold(throw _, identity)`. A failed connection is the error of
the backend, in the effect of the backend.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body
  or response (a form, a multipart upload, a text or binary download)
  gets no method: see "Operations with no method".
- The `style` and `explode` of a parameter are not read. An array has
  the form that is the default of OpenAPI for its place, and an object
  is written as its JSON text. A cookie parameter is not sent.
- A `{name}` of a path that the operation does not declare as a
  parameter has no value. `ApiRequest.uri` then throws
  `NoSuchElementException` when the request is made. Declare the
  parameter in the document, or with an overlay.
- A path parameter that is empty, `.` or `..` throws an
  `IllegalArgumentException`. Every other failure is a `Left`.
- Two parameters that give one Scala name get a number (`id`, `id2`). So
  does a parameter named `client`, and a parameter named `body` of an
  operation that has a body. A parameter that is a keyword is in
  backticks (`` `type` ``).
- `Client.scala` extends `Services`. A document with no operation that
  gets a method gives no `Services.generated.scala`, and `Client.scala`
  then does not compile. Remove `extends Services` from your copy.
- Every name is in one Scala package. `@skmtc/gen-scala-circe` gives a
  model named as a type of the SDK (`Client`, `ApiError`, `ApiRequest`,
  `Services`, `Request`, `Method`) the suffix `Model`. These clashes
  remain. For each, give one of the two another name in the document or
  with an overlay, or change the name in a clone of the generator
  (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | A service and a model | The tag `web` beside a model `WebService` | The compiler says `WebService is already defined` |
  | A type of a method and a model | The inline body of `POST /pets` beside a model `CreateApiPetsBody` | The compiler says `CreateApiPetsBody is already defined` |
  | A tag and a member of the client | A tag named `request`, `baseUri` or `headers` | The compiler reports the two members of one name. Rename the member in your `Client.scala` |
  | Two operations and one method of a service | `GET /pets/{id}` and `GET /pets/id`, or `/orders` and `/orders.` | The run fails: `Registered definition mismatch`. The name comes from core's `toEndpointName` |
- A method name comes from the method and the path (`getApiPetsPetId`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-scala-sttp` copies the source into
your project. The names are in `src/base.ts`. Each part of a method is
one class: a parameter in `src/MethodParameter.ts`, the calls of the
request in `src/RequestSteps.ts`, and the response in
`src/ResponseSteps.ts`.
