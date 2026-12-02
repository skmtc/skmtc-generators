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
| The first tag of an operation | A service: `PetsService.scala` with `final class PetsService` |
| An operation | A method of the service, named from its method and path |
| A path parameter | A parameter of the method, escaped in the path |
| A request body | The parameter `body` |
| A query parameter, a header | A parameter of the method |
| A parameter or a body that is not required | An `Option` with the default `None`, after the required parameters. `None` is not sent |
| The success response | The value of the request: `Request[Either[ApiError, Pet]]`. A response with no body gives `Unit` |
| Each service | A member of `Services` in `Services.scala`, which the client extends: `client.pets` |

Each type comes from `@skmtc/gen-scala-circe`, which this generator
installs with it.

### The text of a value in a request

A parameter is written as its JSON value with no quotes, from the circe
`Encoder` of its type.

| Value | In a path, a query or a header |
|---|---|
| An `OffsetDateTime` | ISO 8601: `2024-05-01T10:00:00Z` |
| An enum | Its value in the document: `sold` |
| A `oneOf` or an `anyOf` (`Json`) | Its JSON. A JSON string has no quotes |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter that is empty, `.` or `..` throws an
`IllegalArgumentException`, and no request is made: a server can read
such a path as another resource.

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
  or response (a multipart upload, a binary download) gets no method.
- An operation with a parameter that is an object, or an array of
  objects, gets no method: in the path, in the query or in a header. The
  form of an object there depends on its `style`, which the client does
  not write.
- An operation whose path has a `{name}` that it does not declare as a
  parameter gets no method.
- The `style` and `explode` of a parameter are not read. An array has
  the form that is the default of OpenAPI for its place. A cookie
  parameter is not sent.
- Two parameters that give one Scala name get a number (`id`, `id2`). So
  does a parameter named as a name that a method reads (`body`,
  `client`). A parameter that is a keyword is in backticks
  (`` `type` ``).
- A tag named as a member of the client (`baseUri`, `headers`,
  `request`) gets a member with the suffix `Api`: `client.requestApi`.
- An inline body or response is a case class in a file of its own.
  `@skmtc/gen-scala-circe` names it from its place in the document: see
  the limits in its README.
- Every name is in one Scala package. `@skmtc/gen-scala-circe` gives a
  model named as a type of the SDK (`Client`, `ApiError`, `ApiRequest`,
  `Services`, `Request`, `Method`) the suffix `Model`. These clashes
  remain. For each, give one of the two another name in the document or
  with an overlay, or change the name in a clone of the generator
  (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | A service and a model | The tag `web` beside a model `WebService` | The run fails: `Registered definition mismatch` |
  | Two operations and one method of a service | `GET /pets/{id}` and `GET /pets/id` | The run fails: `Registered definition mismatch` |
  | Two tags and one member of the client | The tags `request` and `request api` | The run fails: `both give the member 'requestApi'` |
- A method name comes from the method and the path (`getApiPetsPetId`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-scala-sttp` copies the source into
your project. The names are in `src/base.ts`. Each part of a method is
one class: a parameter in `src/MethodParameter.ts`, the calls of the
request in `src/RequestSteps.ts`, and the response in
`src/ResponseSteps.ts`.
