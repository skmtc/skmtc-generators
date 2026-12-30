# @skmtc/gen-go-http

A Go SDK for an OpenAPI document, on `net/http` of the standard library.
Its shape follows [go-github](https://github.com/google/go-github): a
client, a service for each tag, and a typed method for each operation.
The output needs no package outside the standard library, and targets
Go 1.24 or later.

```go
client, err := petstore.NewClient("https://api.example.com", petstore.WithAuthToken(token))

pets, _, err := client.Pets.GetAPIPets(ctx, &petstore.GetAPIPetsOptions{Limit: petstore.Ptr(int64(10))})
pet, resp, err := client.Pets.GetAPIPetsPetID(ctx, 7)
```

## What it writes

```go
// Find a pet by its id.
//
// GET /pets/{petId}
func (s *PetsService) GetAPIPetsPetID(ctx context.Context, petID int64) (*Pet, *Response, error) {
	u, err := expandPath("pets/%v", petID)
	if err != nil {
		return nil, nil, err
	}

	req, err := s.client.NewRequest(ctx, "GET", u, nil)
	if err != nil {
		return nil, nil, err
	}

	var result *Pet

	resp, err := s.client.Do(req, &result)
	if err != nil {
		return nil, resp, err
	}

	return result, resp, nil
}
```

| Part of the document | Go |
|---|---|
| The first tag of an operation | A service: `pets_service.go` with `type PetsService` |
| An operation | A method of the service, named from its method and path |
| The context | The first parameter of each method: `ctx context.Context` |
| A path parameter | A parameter of the method, escaped in the path |
| A request body | The parameter `body` |
| A query parameter, a header | A field of the options struct of the method (`GetAPIPetsOptions`), which the method takes last, as a pointer. `nil` sends none, and a field that is `nil` is not sent |
| The success response | The first result. A response with no body gives no value: `(*Response, error)` |
| Each service | A field of `Services` in `services.go`, which the client embeds: `client.Pets` |

Each type comes from `@skmtc/gen-go-json`, which this generator installs
with it.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `GetAPICakes` and `CreateAPIOrders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `api/cakes_service.generated.go`:

```go
// List the cakes.
//
// GET /cakes
func (s *CakesService) GetAPICakes(ctx context.Context, opts *GetAPICakesOptions) (*CakePage, *Response, error) {
	u := "cakes"

	u, err := addOptions(u, opts)
	if err != nil {
		return nil, nil, err
	}

	req, err := s.client.NewRequest(ctx, "GET", u, nil)
	if err != nil {
		return nil, nil, err
	}

	if opts != nil {
		setHeader(req, "X-Request-Id", opts.XRequestID)
	}

	var result *CakePage

	resp, err := s.client.Do(req, &result)
	if err != nil {
		return nil, resp, err
	}

	return result, resp, nil
}
```

From `api/orders_service.generated.go`:

```go
// Place an order.
//
// POST /orders
func (s *OrdersService) CreateAPIOrders(ctx context.Context, body NewOrder) (*Order, *Response, error) {
	u := "orders"

	req, err := s.client.NewRequest(ctx, "POST", u, requiredBody(body))
	if err != nil {
		return nil, nil, err
	}

	var result *Order

	resp, err := s.client.Do(req, &result)
	if err != nil {
		return nil, resp, err
	}

	return result, resp, nil
}
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-go-http/cake-shop)
folder has the whole output, with the types of `@skmtc/gen-go-json`, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-go-http)
shows what this generator writes for each OpenAPI edge case.

### The text of a value in a request

| Value | In a path, a query or a header |
|---|---|
| A `time.Time` | RFC 3339: `2024-05-01T10:00:00Z` |
| A `oneOf` or an `anyOf` (`json.RawMessage`) | Its JSON. A JSON string has no quotes |
| A string with the format `byte` | Base64 |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter that is empty, `.` or `..` gives an error, and no
request is sent: a server can read such a path as another resource.

A number has no exponent: `1000000`, and not `1e+06`.

A required body is always sent: a `nil` slice is `[]`, a `nil` map is
`{}`, and a `nil` pointer or union is `null`. A body that can be absent
is left out when it is `nil`, with no `Content-Type`. A body of a JSON
media type other than `application/json` is sent with its own
`Content-Type`.

## Set up a project

1. Point `basePath` at the folder of your Go package. The package gets
   the name of that folder.
2. Copy `base-files/client.go` into that folder, and change its
   `package api` line to the name of your package. It holds the client:
   `NewClient`, its options, `NewRequest`, `Do` and the error type. This
   code is the same for every document, so the generator does not write
   it. Add retries, logging and other authentication there.
3. Set `settings.formatter` to `"gofmt -w"` in `skmtc.config.json`.

## The client

| Call | What it does |
|---|---|
| `NewClient(baseURL, opts...)` | Makes a client. It is safe for use by many goroutines |
| `WithHTTPClient(c)` | Sets the `http.Client`: a timeout, a transport, a proxy |
| `WithAuthToken(token)` | Sends `Authorization: Bearer <token>` |
| `WithHeader(name, value)` | Sends a header with each request, such as an API key. A value for `Accept` replaces the default, `application/json` |
| `WithUserAgent(ua)` | Sets the `User-Agent` header |
| `Ptr(v)` | A pointer to `v`, for a field that can be absent |

## Errors

A method returns the error of the `http.Client`, the error of the
context when the context stopped the request, or an `*ErrorResponse`:

```go
pet, resp, err := client.Pets.GetAPIPetsPetID(ctx, 7)

var apiErr *petstore.ErrorResponse
if errors.As(err, &apiErr) && apiErr.Response.StatusCode == http.StatusNotFound {
	// apiErr.Body is the body of the response, as the API sent it.
}
```

An `*ErrorResponse` reports a response with a status outside 200 to 299.
The `*Response` is not `nil` beside it, so the status and the headers of
the response can be read.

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
- Two parameters that give one Go name get a number (`id`, `id2`). So
  does a path parameter named as a name that a method reads (`body`,
  `json`, `time`).
- A tag named as a member of the client (`Services`, `Do`, `NewRequest`,
  `BaseURL`) gets a field with the suffix `API`: `client.ServicesAPI`.
- An inline body or response is a struct in a file of its own. The
  parser names it from the method and the path: the response of
  `GET /store/inventory` is `GetAPIStoreInventoryResponse`.
- Every name is in one Go package. Two clashes remain. For each, give
  one of the two another name in the document or with an overlay, or
  change the name in a clone of the generator (`src/base.ts`).

  | Clash | Example | What happens |
  |---|---|---|
  | A service and a model | The tag `web` beside a model `WebService` | The service type is `WebService2`, with a `DUPLICATE_NAME` warning, but its methods still name `WebService`. The Go compiler reports `s.client undefined` |
  | Two tags and one field of the client | The tags `Services` and `services API` | The run fails: `both give the field 'ServicesAPI'` |
- Two operations that give one method name both get a method: `GET /pets/{id}`
  and `GET /pets/id`. The second method and its options struct have a number
  (`GetAPIPetsID2`, `GetAPIPetsID2Options`), and the run gives a
  `DUPLICATE_NAME` warning.
- A method name comes from the method and the path (`GetAPIPetsPetID`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-go-http` copies the source into your
project. The names are in `src/base.ts`. Each part of a method is one
class: the path, the query and the request in `src/RequestSteps.ts`, the
response in `src/ResponseSteps.ts`, and the options struct in
`src/RequestOptions.ts`.
