# @skmtc/gen-java-http

A Java SDK for an OpenAPI document, on `java.net.http.HttpClient` of the JDK. It
has a client with a builder, a service class for each tag, and a typed method
for each operation. The output needs `jackson-databind` 2.18 or later and no
other library. It needs Java 17 or later.

```java
ApiClient client = ApiClient.builder()
    .baseUrl("https://api.example.com")
    .authToken(token)
    .build();

Api api = new Api(client);

List<Pet> pets = api.pets().getApiPets(10L, PetStatus.SOLD, null);
Pet pet = api.pets().getApiPetsPetId(7L);
```

The models and the signature of each method have the style of
[line-bot-sdk-java](https://github.com/line/line-bot-sdk-java), the official
Java SDK of LINE.

## What it writes

```java
/**
 * List the pets.
 *
 * <p>GET /pets
 *
 * @param limit How many pets to return. (optional)
 * @param status (optional)
 * @param xRequestId (optional)
 * @return The pets.
 */
public List<Pet> getApiPets(Long limit, PetStatus status, String xRequestId) throws IOException, InterruptedException {
  ApiRequest request = new ApiRequest("GET", "/pets")
      .query("limit", limit)
      .query("status", status)
      .header("X-Request-Id", xRequestId);

  return client.send(request, new TypeReference<List<Pet>>() {});
}
```

| Part of the document                                              | Java                                                                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation                                     | A service: `PetsService.java` with `public final class PetsService`                                                                         |
| An operation with no tag                                          | A method of `DefaultService`: `api.default_()`                                                                                              |
| An operation                                                      | A method of the service, named from its method and path                                                                                     |
| A path parameter, a query parameter, a header                     | A parameter of the method, in the order of the document. The client does not send a query parameter or a header that is `null`              |
| A request body                                                    | The last parameter. A body that is a model has the name of the model (`NewPet newPet`). Any other body is `body`                            |
| The success response                                              | The value that the method returns. A response with no body gives a `void` method                                                            |
| The description of the success response                           | The `@return` line of the doc comment                                                                                                       |
| An inline body, an inline response, an inline type of a parameter | A model in a file of its own, named from the operation: `CreateApiPetsBody`, `GetApiPetsResponse`, `GetApiPetsSortParam`                    |
| `deprecated: true`                                                | `@Deprecated` on the method                                                                                                                 |
| Each service                                                      | A method of `Api` in `Api.java`: `api.pets()`                                                                                               |

Each type comes from `@skmtc/gen-java-jackson`, which this generator installs
with it.

### The text of a value in a request

The client writes a value in a path, a query or a header as the text of its
JSON. It uses the `ObjectMapper` that writes each body.

| Value                                | In a path, a query or a header                          |
| ------------------------------------ | ------------------------------------------------------- |
| An enum                              | Its value on the wire: `sold`                           |
| An `OffsetDateTime`                  | ISO 8601: `2024-05-01T10:00:00Z`                        |
| A `oneOf` or an `anyOf` (`JsonNode`) | Its JSON. A JSON string has no quotes                   |
| A record with the one component `value` | The text of `value`                                  |
| An array in the query                | One parameter for each item: `tags=a&tags=b`            |
| An array in a path or a header       | The items with commas between them: `a,b`               |
| An object in the query               | One parameter for each property: `color=red&size=2`     |
| An object in a path or a header      | The keys and the values with commas: `color,red,size,2` |

These are the default styles of OpenAPI: `form` with `explode` for the query,
and `simple` for a path and a header.

A path parameter cannot be `null`, empty, `.` or `..`. The client then throws an
`IllegalArgumentException` and sends no request. A server can read such a path
as another resource.

A number has no exponent: `10000000`, and not `1.0E7`.

The client always sends a required body, and it sends `null` as `null`. It sends
no body and no `Content-Type` when an optional body is `null`. It sends a body
of another JSON media type with the `Content-Type` of that type.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `getApiCakes` and `createApiOrders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `api/CakesService.java`:

```java
  public CakePage getApiCakes(Flavor flavor, Boolean vegan, List<String> tags, Long limit, String cursor, UUID xRequestId) throws IOException, InterruptedException {
    ApiRequest request = new ApiRequest("GET", "/cakes")
        .query("flavor", flavor)
        .query("vegan", vegan)
        .query("tags", tags)
        .query("limit", limit)
        .query("cursor", cursor)
        .header("X-Request-Id", xRequestId);

    return client.send(request, new TypeReference<CakePage>() {});
  }
```

From `api/OrdersService.java`:

```java
  public Order createApiOrders(NewOrder newOrder) throws IOException, InterruptedException {
    ApiRequest request = new ApiRequest("POST", "/orders")
        .body(newOrder);

    return client.send(request, new TypeReference<Order>() {});
  }
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-java-http/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-java-http)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your Java package.
2. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`, as
   `@skmtc/gen-java-jackson` needs.
3. Copy the three files of `base-files/` into that folder, and change their
   `package api;` line to your package. They hold the client: `ApiClient` with
   its builder, `ApiRequest` and `ApiException`.
4. Add `jackson-datatype-jsr310` to your project when the document has a
   `date-time` or a `date`. The client finds each Jackson module on the class
   path.

The code of `base-files/` is the same for every document, so the generator does
not write it. Add retries, logs and other authentication there.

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

A client that sets no `ObjectMapper` gets one with these settings:

- It reads a value that an enum does not know as the constant `UNDEFINED`.
- It writes a date as text.
- It keeps the offset of a `date-time` as the API sent it.

## Errors

Each method declares `throws IOException, InterruptedException`, as
`HttpClient.send` does.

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

`statusCode()`, `headers()` and `body()` give the response. `ApiException`
extends `IOException`, so one `catch (IOException e)` takes each failure of a
call. The `HttpClient` throws an `IOException` when it cannot send a request.
Jackson throws one when it cannot read a body. The `HttpClient` throws an
`InterruptedException` when another thread interrupts the call.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no method.
- An operation whose path has a `{name}` that it does not declare as a parameter
  gets no method.
- The client does not read the `style` and `explode` of a parameter. An array
  and an object have the default form of OpenAPI for their place.
- An array of objects in a query has the JSON of each object as its text.
- A cookie parameter is not a parameter of the method.
- Each parameter of the document is a parameter of the method, required or not.
  A parameter that the document adds changes the signature.
- Two parameters of one type side by side are easy to swap.
- A response with no body gives `null` from a method that returns a value.
- Two parameters that give one Java name get a number (`id`, `id2`).
- A parameter named as a name that a method reads (`request`, `client`) gets a
  number too.
- A parameter that is a word of Java gets an underscore at its end (`class_`).
  The method of `Api` for such a tag gets one too (`api.default_()`).
- Two operations whose method and path give one method name both get a method.
  The second one has a number (`getApiOrders2`), and the run gives a
  `DUPLICATE_NAME` warning.
- `/orders` beside `/orders/` is such a pair. `/a/{user_id}` beside
  `/a/{user-id}` is one too.
- Two tags that give one class (`DNSSEC` and `DNS SEC` both give
  `DNSSECService`) share one service. Its method of `Api` is the one of the
  first one that the run generates (`api.dnssec()`).
- A component can have the name of a service (`PetsService`) or the name `Api`.
  The class of the SDK then gets a number and a file of that name
  (`PetsService2.java`, `Api2.java`). The run gives a `DUPLICATE_NAME` warning.
- A component named `ApiClient`, `ApiRequest` or `ApiException` has the file of
  that hand-written class.
- See the limits of `@skmtc/gen-java-jackson` for the names of models.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-java-http` copies the source into your
project. The names and the two bases are in `src/base.ts`.
`src/ServiceMethod.ts` is the method. `src/RequestSteps.ts` and
`src/ResponseSteps.ts` have a class for each part of the method.
`src/Service.ts` is the class of a tag. `src/Api.ts` is the class that gives
each service.
