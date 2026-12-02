# @skmtc/gen-php-guzzle

A PHP SDK for an OpenAPI document, on [Guzzle](https://docs.guzzlephp.org) 7.
Its shape follows [openai-php/client](https://github.com/openai-php/client):
a client, a service for each tag, and a typed method for each operation.
The output targets PHP 8.2 or later.

```php
$client = new Client(new Transport(new \GuzzleHttp\Client([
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
 */
public function getApiPetsPetId(int $petId): Pet
{
    $data = $this->transport->request(
        method: 'GET',
        path: Transport::expandPath('pets/%s', $petId),
    );

    return Pet::fromArray($data);
}
```

| Part of the document | PHP |
|---|---|
| The first tag of an operation | A service: `Api/PetsService.php` with `final readonly class PetsService` |
| An operation | A method of the service, named from its method and path |
| A path parameter | A parameter of the method, escaped in the path |
| A request body | The parameter `$body` |
| A query parameter, a header | A parameter of the method. One that the document does not require has the default `null`, and is not sent when it is `null`. A caller names it: `getApiPets(limit: 10)` |
| The success response | The value that the method returns. A response with no body gives `void` |
| Each service | A method of `Client` in `Api/Client.php`: `$client->pets()` |

The required parameters of a method are first, because PHP wants each
parameter with a default after each one with none.

Each type comes from `@skmtc/gen-php-dto`, which this generator installs
with it. A model is a class in the folder `Model`, and a service has a
`use` line for each model it names.

### The text of a value in a request

| Value | In a path, a query or a header |
|---|---|
| A boolean | `true` or `false` |
| A case of an enum | Its value |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter that is empty, `.` or `..` throws an
`InvalidArgumentException`, and no request is sent: a server can read
such a path as another resource.

A body is sent as JSON. A body that can be absent is left out when it is
`null`, with no `Content-Type`. A body of a JSON media type other than
`application/json` is sent with its own `Content-Type`.

## Set up a project

1. Add Guzzle to your project: `composer require guzzlehttp/guzzle:^7.0`.
2. Copy `base-files/Transport.php` and `base-files/ApiException.php` into
   the folder `Api` below your `basePath`, beside the generated services.
   This code is the same for every document, so the generator does not
   write it. Add retries, logging and other headers in `Transport`.
3. Give each folder its namespace in `skmtc.config.json`, and set the
   `namespace` line of the two files you copied to the one of `Api`:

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
4. PSR-4 finds the class `PetsService` in `PetsService.php`. The engine
   adds `.generated` to each file name by default, so set
   `generatedSuffix` to `""`, as above. A class map of Composer loads any
   file name, and needs no change.

## The client

| Call | What it does |
|---|---|
| `new Transport($guzzle)` | Takes any `GuzzleHttp\ClientInterface`. Set the base URI, the headers of each request, a timeout and a handler on the Guzzle client |
| `new Client($transport)` | The client of the API |
| `$client->pets()` | The service of the tag `pets` |

End the base URI with a slash. Each path of a service has no leading
slash, so Guzzle keeps the path of the base URI
(`https://api.example.com/v1/` and `pets` give
`https://api.example.com/v1/pets`).

## Errors

A method throws an `ApiException` for a response with a status outside
200 to 299:

```php
try {
    $pet = $client->pets()->getApiPetsPetId(7);
} catch (ApiException $error) {
    $error->statusCode; // 404
    $error->body;       // The decoded JSON of the response, or its text.
    $error->response;   // The PSR-7 response, with its headers.
}
```

A request that got no response throws the `GuzzleException` of Guzzle. A
success response that is not JSON throws a `JsonException`.

## Limits

- The methods are `get`, `post`, `put`, `patch` and `delete`.
- A request body and a response are JSON. An operation with another body
  or response (a multipart upload, a binary download) gets no method.
- An operation with a parameter that is an object, or an array of
  objects, gets no method: in the path, in the query or in a header. The
  form of an object there depends on its `style`, which the transport
  does not write.
- An operation whose path has a `{name}` that it does not declare as a
  parameter gets no method.
- The `style` and `explode` of a parameter are not read. An array has
  the form that is the default of OpenAPI for its place.
- A cookie parameter is not sent.
- Two parameters that give one PHP name get a number (`$id`, `$id2`). So
  does a parameter named as a name that each method has (`$body`,
  `$data`).
- PHP reads the name of a class and of a method in any case. Two tags
  that differ in case only (`petStore` and `petstore`) give two methods
  of the client that PHP reads as one, and PHP reports
  `Cannot redeclare`. Give one of the two tags another name in the
  document or with an overlay.
- The parameters of a method are on one line. Set `settings.formatter`
  to your formatter to wrap them.
- An inline body or response is a class in a file of its own.
  `@skmtc/gen-php-dto` names it from its place in the document: see the
  limits in its README. A `oneOf` or an `anyOf` is `mixed`.
- The two hand-written files and the services are in one folder, `Api`.
  A file at the top of `basePath` can have no namespace prefix, so the
  client is in that folder too.
- A method name comes from the method and the path (`getApiPetsPetId`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-php-guzzle` copies the source into
your project. The names and the folder are in `src/base.ts`. Each part of
a method is one class: the parameters in `src/MethodSignature.ts`, the
request, its path, its query and its headers in
`src/TransportRequest.ts`, and the response in `src/Response.ts`. The
service is `src/Service.ts`, and the client is `src/Client.ts`.
