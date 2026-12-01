# @skmtc/gen-go-http

A Go SDK for an OpenAPI document, on `net/http` of the standard library.
Its shape follows [go-github](https://github.com/google/go-github): a
client, a service for each tag, and a typed method for each operation.
The output targets Go 1.24 or later.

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
	u := fmt.Sprintf("pets/%v", url.PathEscape(fmt.Sprint(petID)))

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
| A query parameter, a header | A field of the options struct of the method (`GetAPIPetsOptions`), which the method takes last, as a pointer. `nil` sends none |
| The success response | The first result. A response with no body gives no value: `(*Response, error)` |
| Each service | A field of `Services` in `services.go`, which the client embeds: `client.Pets` |

Each type comes from `@skmtc/gen-go-json`, which this generator installs
with it.

## Set up a project

1. Point `basePath` at the folder of your Go package. The package gets
   the name of that folder.
2. Copy `base-files/client.go` into that folder, and change its
   `package api` line to the name of your package. It holds the client:
   `NewClient`, its options, `NewRequest`, `Do` and the error type. This
   code is the same for every document, so the generator does not write
   it. Add retries, logging and other authentication there.
3. Run `go get github.com/google/go-querystring`. The client writes the
   query of a request with it.
4. Set `settings.formatter` to `"gofmt -w"` in `skmtc.config.json`.

## The client

| Call | What it does |
|---|---|
| `NewClient(baseURL, opts...)` | Makes a client. It is safe for use by many goroutines |
| `WithHTTPClient(c)` | Sets the `http.Client`: a timeout, a transport, a proxy |
| `WithAuthToken(token)` | Sends `Authorization: Bearer <token>` |
| `WithHeader(name, value)` | Sends a header with each request, such as an API key |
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
- A query parameter that is an array is sent as a repeated key
  (`tags=a&tags=b`), which is the default of OpenAPI. The `style` and
  `explode` of a parameter are not read.
- Two parameters that give one Go name get a number (`id`, `id2`). So
  does a path parameter named as a name of the method (`body`, `url`).
- An inline body or response is a struct in the file of its service.
  `@skmtc/gen-go-json` names it from its place in the document: see the
  limits in its README.
- A method name comes from the method and the path (`GetAPIPetsPetID`).
  Clone the generator and change `toMethodName` in `src/base.ts` to use
  other names.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-go-http` copies the source into your
project. The names are in `src/base.ts`. Each part of a method is one
class: the path and the request in `src/RequestSteps.ts`, the response in
`src/ResponseSteps.ts`, and the options struct in
`src/RequestOptions.ts`.
