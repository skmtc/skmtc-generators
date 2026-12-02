# @skmtc/gen-java-http

A Java SDK for an OpenAPI document, on `java.net.http.HttpClient` of the JDK: a
client with a builder, a service class for each tag, and a typed method for each
operation. The output needs `jackson-databind` 2.15 or later and no other
library, and targets Java 17 or later.

```java
ApiClient client = ApiClient.builder()
    .baseUrl("https://api.example.com")
    .authToken(token)
    .build();

Api api = new Api(client);

List<Pet> pets = api.pets().getApiPets(10L, PetStatus.SOLD, null);
Pet pet = api.pets().getApiPetsPetId(7L);
```

The models and the signature of each method follow
[line-bot-sdk-java](https://github.com/line/line-bot-sdk-java), the official
Java SDK of LINE.

## What it writes

```java
/**
 * List the pets.
 *
 * GET /pets
 *
 * @param limit How many pets to return. (optional)
 * @param status (optional)
 * @param xRequestId (optional)
 */
public List<Pet> getApiPets(Long limit, PetStatus status, String xRequestId) {
  ApiRequest request = new ApiRequest("GET", "/pets")
      .query("limit", limit)
      .query("status", status)
      .header("X-Request-Id", xRequestId);

  return client.send(request, new TypeReference<List<Pet>>() {});
}
```

| Part of the document                                              | Java                                                                                                                                   |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation                                     | A service: `PetsService.java` with `public final class PetsService`                                                                    |
| An operation                                                      | A method of the service, named from its method and path                                                                                |
| A path parameter, a query parameter, a header                     | A parameter of the method, in that order. A query parameter or a header that is `null` is not sent                                     |
| A request body                                                    | The last parameter, `body`                                                                                                             |
| The success response                                              | The value that the method returns. A response with no body gives a `void` method                                                       |
| An inline body, an inline response, an inline enum of a parameter | A record or an enum inside the service, named from the method: `PetsService.CreateApiPetsBody`, `GetApiPetsResponse`, `GetApiPetsSort` |
| `deprecated: true`                                                | `@Deprecated` on the method                                                                                                            |
| Each service                                                      | A method of `Api` in `Api.java`: `api.pets()`                                                                                          |

Each type comes from `@skmtc/gen-java-jackson`, which this generator installs
with it.

### The text of a value in a request

The client writes a value in a path, a query or a header as the text of its
JSON, with the `ObjectMapper` that writes each body.

| Value                                | In a path, a query or a header               |
| ------------------------------------ | -------------------------------------------- |
| An enum                              | Its value on the wire: `sold`                |
| An `OffsetDateTime`                  | ISO 8601: `2024-05-01T10:00:00Z`             |
| A `oneOf` or an `anyOf` (`JsonNode`) | Its JSON. A JSON string has no quotes        |
| An array in the query                | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header       | The items with commas between them: `a,b`    |

A path parameter that is `null`, empty, `.` or `..` gives an
`IllegalArgumentException`, and no request is sent: a server can read such a
path as another resource.

A number has no exponent: `10000000`, and not `1.0E7`.

A required body is always sent: a `null` is sent as `null`. A body that can be
absent is left out when it is `null`, with no `Content-Type`. A body of a JSON
media type other than `application/json` is sent with its own `Content-Type`.

## Set up a project

1. Point `basePath` at the folder of your Java package, and set
   `settings.generatedSuffix` to `""` in `skmtc.config.json`, as
   `@skmtc/gen-java-jackson` needs.
2. Copy the three files of `base-files/` into that folder, and change their
   `package api;` line to your package. They hold the client: `ApiClient` with
   its builder, `ApiRequest` and `ApiException`. This code is the same for every
   document, so the generator does not write it. Add retries, logging and other
   authentication there.
3. Add `jackson-datatype-jsr310` to your project when the document has a
   `date-time` or a `date`. The client finds each Jackson module on the class
   path.

## The client

| Call                   | What it does                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `ApiClient.builder()`  | Starts a client. A client is safe for use by many threads                                                           |
| `.baseUrl(url)`        | Sets the URL that each request starts with. It is needed                                                            |
| `.httpClient(c)`       | Sets the `HttpClient`: a connect timeout, a proxy, an executor                                                      |
| `.objectMapper(m)`     | Sets the `ObjectMapper` that writes each body and reads each response                                               |
| `.timeout(duration)`   | Sets how long one request can take                                                                                  |
| `.authToken(token)`    | Sends `Authorization: Bearer <token>`                                                                               |
| `.header(name, value)` | Sends a header with each request, such as an API key. A value for `Accept` replaces the default, `application/json` |
| `.userAgent(ua)`       | Sets the `User-Agent` header                                                                                        |
| `new Api(client)`      | Gives each service: `api.pets()`                                                                                    |

The `ObjectMapper` of a client that sets none reads a value that an enum does
not know as its constant `UNDEFINED`, and writes a date as text.

## Errors

A method throws an `ApiException` for a response with a status outside 200 to
299:

```java
try {
  Pet pet = api.pets().getApiPetsPetId(7L);
} catch (ApiException e) {
  if (e.statusCode() == 404) {
    // e.body() is the body of the response, as the API sent it.
  }
}
```

`statusCode()`, `headers()` and `body()` give the response. No exception of the
SDK is checked. A request that cannot be sent, and a body that cannot be read,
give an `UncheckedIOException` with the `IOException` of the `HttpClient` or of
Jackson as its cause. A thread that is interrupted stays interrupted.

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
- Each parameter of the document is a parameter of the method, required or not.
  A parameter that the document adds changes the signature. Two parameters of
  one type side by side are easy to swap.
- A response with no body gives `null` from a method that returns a value.
- Two parameters that give one Java name get a number (`id`, `id2`). So does a
  parameter named as a name that a method reads (`body`, `request`, `client`). A
  parameter that is a word of Java gets a trailing underscore (`class_`), and so
  does the method of `Api` for such a tag (`api.default_()`).
- Two operations whose method and path give one method name fail the run with
  `Registered definition mismatch`: `/orders` beside `/orders/`, or
  `/a/{user_id}` beside `/a/{user-id}`.
- A response component that is an inline object is a record in each service that
  reads it.
- A component named `Api`, `ApiClient`, `ApiRequest`, `ApiException` or as a
  service (`PetsService`) has the file of that class. See the limits of
  `@skmtc/gen-java-jackson` for the names of models.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-java-http` copies the source into your
project. The names are in `src/base.ts`. `src/ServiceMethod.ts` is the method,
with a class for each part of it in `src/RequestSteps.ts` and
`src/ResponseSteps.ts`. `src/Service.ts` is the class of a tag, and `src/Api.ts`
the class that gives each service.
