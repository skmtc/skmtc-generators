# @skmtc/gen-php-guzzle

A PHP SDK for an OpenAPI document, on [Guzzle](https://docs.guzzlephp.org) 7.
Its shape follows [openai-php/client](https://github.com/openai-php/client): a
client, a service for each tag, and a typed method for each operation. The
output needs PHP 8.2 or later.

```php
$client = new Client(new ApiTransport(new \GuzzleHttp\Client([
    'base_uri' => 'https://api.example.com/v1/',
    'headers' => ['Authorization' => 'Bearer ' . $token],
])));

$pets = $client->pets()->getApiPets(limit: 10);
$pet = $client->pets()->getApiPetsPetId(7);
```

## What it writes

```php
/**
 * Find a pet by its id.
 *
 * GET /pets/{petId}
 *
 * @throws ApiException
 * @throws GuzzleException
 * @throws JsonException
 */
public function getApiPetsPetId(int $petId): Pet
{
    $data = $this->transport->request(
        method: 'GET',
        path: ApiTransport::expandPath('pets/%s', $petId),
    );

    return Pet::from($data);
}
```

| Part of the document           | PHP                                                                                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The first tag of an operation  | A service: `Api/PetsService.php` with `final readonly class PetsService`                                                                                                    |
| An operation with no tag       | The service `DefaultService`, which the client gives as `$client->default()`                                                                                                |
| An operation                   | A method of the service. Its name comes from its HTTP method and its path                                                                                                   |
| A path parameter               | A parameter of the method with no default. The transport escapes its value in the path                                                                                      |
| A request body                 | The parameter `$body`                                                                                                                                                       |
| A query parameter, a header    | A parameter of the method. One that is not `required` has the default `null`, and the transport leaves it out when it is `null`. A caller names it: `getApiPets(limit: 10)` |
| The success response           | The value that the method returns. A response with no body gives `void`                                                                                                     |
| A JSON response with no schema | `mixed`: the method returns the decoded JSON as it is                                                                                                                       |
| Each service                   | A method of `Client` in `Api/Client.php`: `$client->pets()`                                                                                                                 |

The parameters with no default are first, because PHP wants each parameter with
a default after each one with none. A path parameter never has a default: a path
has no form for a part that is not there.

Each type comes from `@skmtc/gen-php-dto`, which this generator installs with
it. A model is a class in the folder `Model`, and a service has a `use` line for
each model it names.

The parser of Skmtc makes each inline body, response and parameter with
properties a component. `@skmtc/gen-php-dto` writes it as a class. The name
comes from the operation and the place: `CreateApiPetsBody`,
`GetApiStoreInventoryResponse`, `GetApiPetsFilterParam`. An inline enum of two
values or more is a backed enum, such as `GetApiFilesOrderParam`.

### The text of a value in a request

The hand-written transport sends each value in the default form of OpenAPI for
its place. The generator reads no `style` and no `explode`.

| Value                                    | In a path, a query or a header                 |
| ---------------------------------------- | ---------------------------------------------- |
| A boolean                                | `true` or `false`                              |
| A case of an enum                        | Its value                                      |
| An array in the query                    | One parameter for each item: `tags=a&tags=b`   |
| An object or a map in the query          | One parameter for each key: `color=red&size=3` |
| An array in a path or a header           | The items with commas between them: `a,b`      |
| An object or a map in a path or a header | Its JSON                                       |

The transport tells an array from a map with `array_is_list`. An empty PHP array
is thus an array.

A path parameter that is empty, `.` or `..` throws an
`InvalidArgumentException`. The transport then sends no request: a server can
read such a path as another resource.

The transport sends a body as JSON. It sends no body and no `Content-Type` for a
body that is `null`. For a JSON media type other than `application/json`, it
sends the `Content-Type` of the document.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `getApiCakes` and `createApiOrders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `src/Api/CakesService.php`:

```php
    public function getApiCakes(?Flavor $flavor = null, ?bool $vegan = null, ?array $tags = null, ?int $limit = null, ?string $cursor = null, ?string $xRequestId = null): CakePage
    {
        $data = $this->transport->request(
            method: 'GET',
            path: 'cakes',
            query: [
                'flavor' => $flavor,
                'vegan' => $vegan,
                'tags' => $tags,
                'limit' => $limit,
                'cursor' => $cursor,
            ],
            headers: [
                'X-Request-Id' => $xRequestId,
            ],
        );

        return CakePage::from($data);
    }
```

From `src/Api/OrdersService.php`:

```php
    public function createApiOrders(NewOrder $body): Order
    {
        $data = $this->transport->request(
            method: 'POST',
            path: 'orders',
            body: $body,
            contentType: 'application/json',
        );

        return Order::from($data);
    }
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-php-guzzle/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-php-guzzle)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Add Guzzle to your project: `composer require guzzlehttp/guzzle:^7.0`.
2. Copy `base-files/ApiTransport.php` and `base-files/ApiException.php` into the
   folder `Api` below your `basePath`, beside the generated services. This code
   is the same for every document, so the generator does not write it. Add
   retries, logs and other headers in `ApiTransport`.
3. Give each folder its namespace in `skmtc.config.json`. Then set the
   `namespace` line of the two files you copied to the namespace of `Api`.

   ```json
   {
     "settings": {
       "generatedSuffix": "",
       "packages": [
         { "rootPath": "Api", "moduleName": "Acme\\Shop\\Api" },
         { "rootPath": "Model", "moduleName": "Acme\\Shop\\Model" }
       ]
     }
   }
   ```

   With no `packages`, the namespaces are `Api` and `Model`.
4. PSR-4 finds the class `PetsService` in `PetsService.php`. The engine adds
   `.generated` to each file name by default, so set `generatedSuffix` to `""`,
   as above. A class map of Composer loads any file name, and needs no change.

## The client

| Call                        | What it does                                                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `new ApiTransport($guzzle)` | Takes any `GuzzleHttp\ClientInterface`. Set the base URI, the headers of each request, a timeout and a handler on the Guzzle client |
| `new Client($transport)`    | The client of the API                                                                                                               |
| `$client->pets()`           | The service of the tag `pets`                                                                                                       |

End the base URI with a slash. No path of a service starts with a slash, so
Guzzle keeps the path of the base URI (`https://api.example.com/v1/` and `pets`
give `https://api.example.com/v1/pets`).

## Errors

A method throws an `ApiException` for a response with a status outside 200 to
299:

```php
try {
    $pet = $client->pets()->getApiPetsPetId(7);
} catch (ApiException $error) {
    $error->statusCode; // 404
    $error->body;       // The decoded JSON of the response, or its text.
    $error->response;   // The PSR-7 response, with its headers.
}
```

A request that got no response throws the `GuzzleException` of Guzzle. A success
response that is not JSON throws a `JsonException`. The doc comment of each
method has a `@throws` line for each of the three.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body or
  response (a multipart upload, a binary download) gets no method.
- An operation with a JSON request body that has no schema gets no method.
- An operation whose path has a `{name}` that it does not declare as a parameter
  gets no method.
- The generator does not read the `style` and the `explode` of a parameter. Each
  value has the default form of OpenAPI for its place: see the table above.
  Change `ApiTransport` for an API that wants another form.
- The transport does not send a cookie parameter.
- The document can say that a success response has a class. An empty body then
  fails with a `TypeError` in `from`: the transport returns `null` for it.
- A body that is an empty map goes out as `[]`, and not as `{}`. A body that is
  a class with no value goes out as `{}`.
- Two parameters that give one PHP name get a number (`$id`, `$id2`). So does a
  parameter with a name that each method has (`$body`, `$data`).
- A model with the name of a class that a service names (`ApiTransport`,
  `ApiException`, `GuzzleException`, `JsonException`) fails the run. The message
  names both classes. Give the model another name in the document or with an
  overlay. Or change the name of the hand-written class in `src/base.ts` of a
  clone.
- Two paths that give one method name both get a method: `/orders` beside
  `/orders/`, or `/application.changeStage` beside
  `/application.change_stage`. The second one has a number (`getApiOrders2`),
  and the run gives a `DUPLICATE_NAME` warning. To choose the names, give one of
  the two another path with an overlay, or change the name in a clone.
- PHP reads the name of a class and of a method in any case. Two tags that
  differ in case only (`petStore` and `petstore`) give two methods of the
  client. PHP reads them as one, and reports `Cannot redeclare`. Give one of the
  two tags another name in the document or with an overlay.
- The parameters of a method are on one line. Skmtc has no formatter for PHP.
  To format the output, run your formatter on it after `skmtc generate`, for
  example `php-cs-fixer fix`.
- An inline body or response with properties is a class in a file of its own.
  A `oneOf` or an `anyOf` can be `mixed`. See the limits in the README of `@skmtc/gen-php-dto`.
- The two hand-written files and the services are in one folder, `Api`. A file
  at the top of `basePath` can have no namespace prefix, so the client is in
  that folder too.
- A method name comes from the HTTP method and the path (`getApiPetsPetId`).
  Clone the generator and change `toServiceMethodBase` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-php-guzzle` copies the source into your
project.

- `src/base.ts` has each name:
  - the method of an operation;
  - the class and the file of a service;
  - the hand-written transport: its class, its methods and the arguments of
    `request`.
- Each part of a method is one class:
  - `src/MethodSignature.ts` has the parameters.
  - `src/TransportRequest.ts` has the request, its path, its query and its
    headers.
  - `src/Response.ts` has the response.
- `src/Service.ts` is the service, and `src/Client.ts` is the client.
