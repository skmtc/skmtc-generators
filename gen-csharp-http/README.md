# @skmtc/gen-csharp-http

A C# SDK for an OpenAPI document, on `System.Net.Http.HttpClient`. It has a
client, a service for each tag, and a typed method for each operation. The
output needs no package outside .NET, and targets .NET 9 or later.

```csharp
var http = new HttpClient { BaseAddress = new Uri("https://api.example.com/v1/") };
http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

var client = new ApiClient(http);

var pets = await client.Pets.GetApiPetsAsync(limit: 10);
var pet = await client.Pets.GetApiPetsPetIdAsync(7, cancellationToken);
```

## What it writes

```csharp
/// <summary>
/// Everything about your pets.
/// </summary>
public sealed partial class PetsService(ApiClient client)
{
    /// <summary>
    /// List the pets.
    ///
    /// GET /pets
    /// </summary>
    public Task<IReadOnlyList<Pet>> GetApiPetsAsync(long? limit = null, string? xRequestId = null, CancellationToken cancellationToken = default)
    {
        var request = new ApiRequest(HttpMethod.Get, "/pets")
            .WithQuery("limit", limit)
            .WithHeader("X-Request-Id", xRequestId);

        return client.SendAsync<IReadOnlyList<Pet>>(request, cancellationToken);
    }
}
```

| Part of the document          | C#                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation | A service: `PetsService.generated.cs` with `class PetsService`                                                      |
| An operation with no tag      | A method of `DefaultService`: `client.Default`. An operation with the tag `default` is in the same service          |
| The `summary` of an operation | The `<summary>` of the method, with the route below it. With a `description` too, that is the `<remarks>`           |
| An operation                  | A method of the service, named from its method and path, with the suffix `Async`                                    |
| A path parameter              | A parameter of the method, escaped in the path                                                                      |
| A request body                | The parameter `body`                                                                                                |
| A query parameter, a header   | A parameter of the method. One that can be absent has `?` and the default `null`, and is not sent when it is `null` |
| The success response          | The value of the task: `Task<Pet>`. A response with no body gives `Task`                                            |
| The cancellation token        | The last parameter of each method                                                                                   |
| Each service                  | A property of the client in `ApiClientServices.generated.cs`: `client.Pets`                                         |

C# takes a parameter with a default value only after each parameter with none.
So the parameters that the API needs come first, in this order: the path, the
body, the query, the headers. The ones that can be absent come after them, in
the same order. Pass those by name: `limit: 10`.

Each type comes from `@skmtc/gen-csharp-stj`, which this generator installs with
it.

### The text of a value in a request

The client writes a value in a path, a query or a header as its JSON, with no
quotes around a string.

| Value                          | In a path, a query or a header               |
| ------------------------------ | -------------------------------------------- |
| A `DateTimeOffset`             | ISO 8601: `2024-05-01T10:00:00+00:00`        |
| A `DateOnly`                   | `2024-05-01`                                 |
| An enum                        | Its value in the document: `in_stock`        |
| A `byte[]`                     | Base64                                       |
| An array in the query          | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b`    |

A path parameter that is `null`, empty, `.` or `..` throws an
`ArgumentException`, and the client sends no request. A server can read such a
path as another resource.

The client always sends a required body, and it sends a body that is `null` as
`null`. It leaves out a body that can be absent when the body is `null`. It
sends a body of a JSON media type other than `application/json` with its own
`Content-Type`. The client writes the JSON of a body before it sends the
request. Thus the request has a `Content-Length`, and `HttpClient` does not send
it in chunks.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the operations `listCakes` and `createOrder`, so you
can compare generators. This generator names a method from its method and
path: `CreateApiOrdersAsync`.

`listCakes` gets no method from this generator. Its query parameter `tags`
is an array with `explode: false`, which is one of the [limits](#limits).

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `Api/OrdersService.generated.cs`:

```csharp
    public Task<Order> CreateApiOrdersAsync(NewOrder body, CancellationToken cancellationToken = default)
    {
        var request = new ApiRequest(HttpMethod.Post, "/orders")
            .WithBody(body);

        return client.SendAsync<Order>(request, cancellationToken);
    }
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-csharp-http/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-csharp-http)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Point `basePath` at the folder of your C# project. The namespace gets the
   name of that folder: `./src/PetStore` gives `PetStore`.
2. Copy the three files of `base-files/` into that folder, and change their
   `namespace Api;` line to your namespace. They hold the client (`ApiClient`),
   the request (`ApiRequest`) and the error (`ApiException`). This code is the
   same for every document, so the generator does not write it. Add retries and
   logging there, or in a `DelegatingHandler` of the `HttpClient`.
3. Add `@skmtc/gen-csharp-stj` to the stack with this generator.

## The client

| Member                                            | What it does                                                                                                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `new ApiClient(httpClient, jsonOptions?)`         | Makes a client on an `HttpClient`. The base address, the authentication, the timeout and the proxy are settings of the `HttpClient` |
| `client.Pets`                                     | The service of a tag. The first read makes it, and each later read gives the same object                                            |
| `client.SendAsync<T>(request, cancellationToken)` | Sends a request, and reads the JSON of the response. Each generated method calls it                                                 |
| `client.SendAsync(request, cancellationToken)`    | Sends a request whose response has no body to read                                                                                  |

Set `HttpClient.BaseAddress` to the URL of the API **with a slash at its end**:
`https://api.example.com/v1/`. .NET drops the last part of a base address that
has none.

`ApiClient` and each service are `partial`. A file of yours can add members to
them.

## Errors

A method throws the exception of the `HttpClient` (`HttpRequestException`,
`TaskCanceledException`), or an `ApiException`:

```csharp
try
{
    var pet = await client.Pets.GetApiPetsPetIdAsync(7);
}
catch (ApiException error) when (error.StatusCode == HttpStatusCode.NotFound)
{
    // error.Body is the body of the response, as the API sent it.
}
```

An `ApiException` reports a response with a status outside 200 to 299. It has
the status, the body as text, and the headers of the response.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no method.
- A parameter can be an object, or an array of objects. Its operation gets no
  method. This applies in the path, in the query and in a header.
- A parameter can have a form that the client does not write. One such form is a
  `style` that is not the default of its place. The other is an array in the
  query with `explode: false`. Its operation gets no method.
- An operation with a required cookie gets no method. The client does not send a
  cookie that can be absent.
- A path can have a `{name}` that the operation does not declare. The client
  sends that path as it is, and the API refuses the request.
- The response is the first success response of the document. A method that
  gives a value never gives `null`, also when the schema of the response says
  `nullable`. A response with the status 204 throws an
  `InvalidOperationException`. A response with the JSON `null` throws an
  `InvalidOperationException` for a reference type (a record, a list, a
  `string`). For a value type (`long`, `bool`, `DateTimeOffset`) it throws a
  `JsonException`: `System.Text.Json` refuses that `null` itself.
- Two parameters that give one C# name get a number (`id`, `id2`). So does a
  parameter named as a name that a method reads (`body`, `request`, `client`,
  `cancellationToken`).
- The constructor of a service is public. A service is a class with a primary
  constructor, and C# cannot make that constructor `internal`. Read a service
  from the client (`client.Pets`).
- A method has no `<param>` comments.
- `ApiRequest` writes a parameter with reflection
  (`JsonSerializer.SerializeToElement`). Thus the SDK is not safe for the
  trimmer or for native AOT.
- The parser of Skmtc makes an inline object of a body, a response or a
  parameter a component. Thus it is a record in a file of its own. The parser
  names it from the method and the path: the body of `POST /pets` is
  `CreateApiPetsBody`, and the response of `GET /store/inventory` is
  `GetApiStoreInventoryResponse`. A body that is a list or a string has no
  declaration in C#, so the method writes its type in place.
- An operation that the client cannot send gets no method. The models of its
  inline objects still have files.
- Every name is in one namespace. The generator makes no check for these
  clashes. For each, give one of the two another name in the document or with an
  overlay. You can also change the name in a clone of the generator.

  | Clash                              | Example                                     | What happens                                                |
  | ---------------------------------- | ------------------------------------------- | ----------------------------------------------------------- |
  | A service and a model              | The tag `pets` beside a model `PetsService` | The service is `PetsService2`, with a `DUPLICATE_NAME` warning |
  | Two operations and one method      | `GET /pets/{id}` and `GET /pets/id`         | The second method has a counter (`GetApiPetsIdAsync2`), with a `DUPLICATE_NAME` warning |
  | A model and a type of .NET         | A model `Uri` or `String`                   | The model hides the type of .NET, and the compiler says so  |
  | A tag and a member of every object | The tag `ToString` or `Equals`              | The compiler reports a member that hides another (`CS0108`) |
  | A tag and a method of the client   | The tag `sendAsync`                         | The compiler reports two members of one name (`CS0102`)     |
- `@skmtc/gen-csharp-stj` gives a model the suffix `Model` when it has the name
  of a type of .NET in the signatures of the SDK (`Task`, `HttpClient`,
  `CancellationToken`): `TaskModel`.
- A model named as a hand-written class (`ApiClient`, `ApiRequest`,
  `ApiException`) keeps its name. The compiler reports two types of one name
  (`CS0101`). The hand-written files are yours: give the class another name
  there, and in `src/base.ts` of a clone of the generator.
- A method name comes from the method and the path (`GetApiPetsPetIdAsync`).
  Clone the generator and change `toServiceMethodBase` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-csharp-http` copies the source into your
project. The names of a tag, of a service and of a method are in `src/base.ts`.
Each part of a method is one class: the request and its parameters in
`src/RequestSteps.ts`, the response in `src/ResponseSteps.ts`, and the signature
in `src/ServiceMethod.ts`. The rules for which operations get a method are in
`src/OperationSupport.ts`.
