# @skmtc/gen-scala-sttp

A Scala 3 SDK for an OpenAPI document, on
[sttp client 4](https://sttp.softwaremill.com) and circe. It has a
client, a service for each tag, and a typed method for each operation. A method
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
| An operation with no tag | A method of `DefaultService`: `client.default` |
| An operation | A method of the service, named from its method and path. Its comment has the summary, the method and path, and a `@param` line for each parameter that has a description |
| A path parameter | A parameter of the method, escaped in the path |
| A request body | The parameter `body` |
| A query parameter, a header | A parameter of the method |
| A parameter or a body that is not required | An `Option` with the default `None`, after the required parameters. `None` is not sent |
| The success response | The value of the request: `Request[Either[ApiError, Pet]]`. A response with no body gives `Unit`. A JSON media type with no schema is no body too. Another media type with no schema gets no method |
| An inline body, response or parameter (an object, a union, an enum of two values or more) | A model in a file of its own. The parser makes it a component, with a name from its operation: `CreateApiPetsBody`, `GetApiPetsResponse`, `GetApiPetsSortParam` |
| An inline parameter, body or response that is an enum of one value | An enum in the file of the service, named from the method: `GetApiPetsMode` |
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

The client writes a parameter as its JSON value with no quotes, from the
circe `Encoder` of its type.

| Value | In a path, a query or a header |
|---|---|
| An `OffsetDateTime` | ISO 8601: `2024-05-01T10:00:00Z` |
| An enum | Its value in the document: `sold` |
| A `oneOf` or an `anyOf` (`Json`) | Its JSON. A JSON string has no quotes |
| An object | Its JSON text: `{"name":"rex"}` |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter that is empty, `.` or `..` throws an
`IllegalArgumentException`, and the client makes no request. A server
can read such a path as another resource. Change `ApiRequest.path` in
your `Client.scala` for another rule.

A number has no exponent: `1000000`, and not `1.0E6`.

The client sends a body with the `Content-Type` of the document. A JSON
media type other than `application/json` keeps its own. The client sends
no body for `None`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `getApiCakes` and `createApiOrders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `api/CakesService.generated.scala`:

```scala
  def getApiCakes(
    flavor: Option[Flavor] = None,
    vegan: Option[Boolean] = None,
    tags: Option[List[String]] = None,
    limit: Option[Long] = None,
    cursor: Option[String] = None,
    xRequestId: Option[UUID] = None
  ): Request[Either[ApiError, CakePage]] =
    client
      .request(Method.GET, "/cakes")
      .query("flavor", flavor)
      .query("vegan", vegan)
      .query("tags", tags)
      .query("limit", limit)
      .query("cursor", cursor)
      .header("X-Request-Id", xRequestId)
      .as[CakePage]
```

From `api/OrdersService.generated.scala`:

```scala
  def createApiOrders(
    body: NewOrder
  ): Request[Either[ApiError, Order]] =
    client
      .request(Method.POST, "/orders")
      .body(body, "application/json")
      .as[Order]
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-scala-sttp/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-scala-sttp)
shows what this generator writes for each OpenAPI edge case.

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
     "com.softwaremill.sttp.client4" %% "core" % "4.0.27",
     "io.circe" %% "circe-core" % "0.14.17",
     "io.circe" %% "circe-parser" % "0.14.17"
   )
   ```

   sttp client 4.0.27 is the newest release that Scala 3.3 can read.
   sttp client 4.1.4 needs Scala 3.9 or later.

4. Skmtc has no formatter for Scala. To format the output, run your
   formatter on it after `skmtc generate`, for example `scalafmt`.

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
  or response gets no method: a form, a multipart upload, a text or
  binary download. See "Operations with no method".
- The generator ignores the `style` and `explode` of a parameter. An
  array has the default form of OpenAPI for its place. An object is its
  JSON text. The client sends no cookie parameter, and the method has no
  parameter for one.
- A `{name}` of a path that the operation does not declare as a
  parameter has no value. `ApiRequest.uri` then throws
  `NoSuchElementException` when the code calls the method. Declare the
  parameter in the document, or with an overlay.
- A path parameter that is empty, `.` or `..` throws an
  `IllegalArgumentException`. A `{name}` with no parameter throws
  `NoSuchElementException` (above). Every other failure is a `Left`.
- The body of an `ApiError.Status` is text. The generator does not read
  the error schema of the document. Read it with
  `io.circe.parser.decode[ErrorBody](body)`. The reference guide gives
  sttp's `ResponseException` here.
- Two parameters that give one Scala name get a number (`id`, `id2`). So
  does a parameter named `client`, and a parameter named `body` of an
  operation that has a body. A parameter that is a keyword is in
  backticks (`` `type` ``).
- `Client.scala` extends `Services`. A document with no operation that
  gets a method gives no `Services.generated.scala`, and `Client.scala`
  then does not compile. Remove `extends Services` from your copy.
- Two tags that give one class (`2` and `x2` both give `X2Service`) share
  one service. The client gives it by the name of the first one that the
  run generates (`` client.`2` ``).
- Every name is in one Scala package. `@skmtc/gen-scala-circe` gives a
  model named as a type of the SDK (`Client`, `ApiError`, `ApiRequest`,
  `Services`, `Request`, `Method`) the suffix `Model`. These clashes
  remain. For each, give one of the two another name in the document or
  with an overlay. You can also change the name in a clone of the
  generator (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | A service and a model | The tag `web` beside a model `WebService` | The service is `WebService2`, and `client.web` gives it. The run gives a `DUPLICATE_NAME` warning |
  | An enum of a method and a model | The inline parameter `mode` of `GET /pets` (an `enum` of one value) beside a model `GetApiPetsMode` | The compiler says `GetApiPetsMode is already defined` |
  | A tag and a member of the client | A tag named `request`, `baseUri` or `headers` | The compiler reports the two members of one name. Rename the member in your `Client.scala` |
  | Two operations and one method of a service | `GET /pets/{id}` and `GET /pets/id`, or `/orders` and `/orders.` | The second method gets a number (`getApiPetsId2`), and the run gives a `DUPLICATE_NAME` warning. The name comes from core's `toEndpointName` |
- A method name comes from the method and the path (`getApiPetsPetId`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-scala-sttp` copies the source into
your project. The names are in `src/base.ts`. Each part of a method is
one class: a parameter in `src/MethodParameter.ts`, the request in
`src/ServiceRequest.ts`, its calls in `src/RequestSteps.ts`, and the
response in `src/ResponseSteps.ts`.
