# @skmtc/gen-java-http

A Java SDK for an OpenAPI document, on `java.net.http.HttpClient` of the
JDK. Its shape is that of a hand-written Java client: a client with a
builder, a service class for each tag, and a typed method for each
operation. The output needs `jackson-databind` 2.15 or later and no
other library, and targets Java 17 or later.

```java
ApiClient client = ApiClient.builder()
    .baseUrl("https://api.example.com")
    .authToken(token)
    .build();

Api api = new Api(client);

List<Pet> pets = api.pets().getApiPets(new GetApiPetsOptions(10L, null, null));
Pet pet = api.pets().getApiPetsPetId(7L);
```

## What it writes

```java
/**
 * Find a pet by its id.
 *
 * GET /pets/{petId}
 *
 * @param petId The id of the pet.
 */
public Pet getApiPetsPetId(Long petId) {
  ApiRequest request = new ApiRequest("GET", "/pets/{petId}")
    .path("petId", petId);

  return client.send(request, new TypeReference<Pet>() {});
}
```

| Part of the document | Java |
|---|---|
| The first tag of an operation | A service: `PetsService.java` with `public class PetsService` |
| An operation | A method of the service, named from its method and path |
| A path parameter | A parameter of the method, escaped in the path |
| A request body | The parameter `body` |
| A query parameter, a header | A component of the options record of the method (`GetApiPetsOptions`), which the method takes last. A component that is `null` is not sent |
| The success response | The value that the method returns. A response with no body gives a `void` method |
| Each service | A method of `Api` in `Api.java`: `api.pets()` |

Each type comes from `@skmtc/gen-java-jackson`, which this generator
installs with it.

### The text of a value in a request

The client writes a value in a path, a query or a header as the text of
its JSON, with the `ObjectMapper` that writes each body.

| Value | In a path, a query or a header |
|---|---|
| An enum | Its value on the wire: `sold` |
| An `OffsetDateTime` | ISO 8601: `2024-05-01T10:00:00Z` |
| A `oneOf` or an `anyOf` (`JsonNode`) | Its JSON. A JSON string has no quotes |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter that is `null`, empty, `.` or `..` gives an
`IllegalArgumentException`, and no request is sent: a server can read
such a path as another resource.

A number has no exponent: `10000000`, and not `1.0E7`.

A required body is always sent: a `null` is sent as `null`. A body that
can be absent is left out when it is `null`, with no `Content-Type`. A
body of a JSON media type other than `application/json` is sent with
its own `Content-Type`.

## Set up a project

1. Point `basePath` at the folder of your Java package, and set
   `settings.generatedSuffix` to `""` in `skmtc.config.json`, as
   `@skmtc/gen-java-jackson` needs.
2. Copy the three files of `base-files/` into that folder, and change
   their `package api;` line to your package. They hold the client:
   `ApiClient` with its builder, `ApiRequest` and `ApiException`. This
   code is the same for every document, so the generator does not write
   it. Add retries, logging and other authentication there.
3. Add `jackson-datatype-jsr310` to your project when the document has a
   `date-time` or a `date`. The client finds each Jackson module on the
   class path.

## The client

| Call | What it does |
|---|---|
| `ApiClient.builder()` | Starts a client. A client is safe for use by many threads |
| `.baseUrl(url)` | Sets the URL that each request starts with. It is needed |
| `.httpClient(c)` | Sets the `HttpClient`: a connect timeout, a proxy, an executor |
| `.objectMapper(m)` | Sets the `ObjectMapper` that writes each body and reads each response |
| `.timeout(duration)` | Sets how long one request can take |
| `.authToken(token)` | Sends `Authorization: Bearer <token>` |
| `.header(name, value)` | Sends a header with each request, such as an API key. A value for `Accept` replaces the default, `application/json` |
| `.userAgent(ua)` | Sets the `User-Agent` header |
| `new Api(client)` | Gives each service: `api.pets()` |

## Errors

A method throws an `ApiException` for a response with a status outside
200 to 299:

```java
try {
  Pet pet = api.pets().getApiPetsPetId(7L);
} catch (ApiException e) {
  if (e.statusCode() == 404) {
    // e.body() is the body of the response, as the API sent it.
  }
}
```

`statusCode()`, `headers()` and `body()` give the response. No exception
of the SDK is checked. A request that cannot be sent, and a body that
cannot be read, give an `UncheckedIOException` with the `IOException` of
the `HttpClient` or of Jackson as its cause. A thread that is
interrupted stays interrupted.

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
  the form that is the default of OpenAPI for its place.
- The options record of a method has a component for each query
  parameter and each header, required or not. The method reads the
  record, so pass one with each component `null`, and not `null`.
- A response with no body gives `null` from a method that returns a
  value.
- Two parameters that give one Java name get a number (`id`, `id2`). So
  does a path parameter named as a name that a method reads (`body`,
  `request`, `client`, `options`). A parameter that is a word of Java
  gets a trailing underscore (`class_`), and so does the method of `Api`
  for such a tag (`api.default_()`).
- An inline body or response is a record in a file of its own.
  `@skmtc/gen-java-jackson` names it from its place in the document: see
  the limits in its README.
- Every name is in one Java package. These clashes remain. For each,
  give one of the two another name in the document or with an overlay,
  or change the name in a clone of the generator (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | A service and a model | The tag `web` beside a model `WebService` | The run fails: `Registered definition mismatch` |
  | An options record and a model | `GET /pets` with a query parameter, beside a model `GetApiPetsOptions` | The same message |
  | A model and a type that the SDK reads | A model `Api`, `ApiClient`, `ApiRequest`, `ApiException` or `TypeReference` | `javac` reports the second declaration, or the wrong type |
  | Two tags and one method of `Api` | The tags `HTTPApi` and `httpApi` | The run fails: `both give the method 'httpApi' of Api` |
- A method name comes from the method and the path (`getApiPetsPetId`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-java-http` copies the source into
your project. The names are in `src/base.ts`. Each part of a method is
one class: the request and each of its values in `src/RequestSteps.ts`,
the response in `src/ResponseSteps.ts`, and the options record in
`src/RequestOptions.ts`. The service class is in `src/Service.ts`, and
`Api` in `src/Api.ts`.
