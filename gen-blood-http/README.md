# @skmtc/gen-blood-http

A [Blood](https://github.com/anomalyco/blood) SDK for an OpenAPI document,
on the package `http`. It writes a service for each tag, with a typed
function for each operation. The compiler derives the client from it. The
output compiles with Blood 0.0.26 or later.

```blood
provide { http.Client.Host, http.Client.Bearer(token), http.Call.FromClient } {
    let cakes = CakesApi.Http.Client { base: "https://cake.shop/v1" }

    let cake = cakes.get_api_cakes_cake_id("opera")?
    let page = cakes.get_api_cakes(.Some(.Lemon), .None, .None, .Some(10), .None, .None)?
}
```

Its style follows `@derive(http.Api)` in the README of the package `http`:
the API is a Blood `service`, and the compiler writes the rest. So
the SDK has no code of its own that sends a request.

## What it writes

| Part of the document | Blood |
|---|---|
| A tag | `pub service CakesApi`, in a file of its own. An operation with no tag is in `DefaultApi` |
| An operation | A function of the service of its first tag, named from its method and path |
| A path, query, header or cookie parameter | An argument in snake case. One that is not required is an `Option`, and `.None` is not sent |
| A list in the query | `Vec<T>`: a parameter for each item. An empty list is not sent |
| A JSON request body | The last argument, `body`, with the type of its schema |
| Any other request body | `body: [u8]`, and `content_type` before it |
| A JSON response | The type of its schema |
| A response with no body | `()` |
| Any other response, such as text, an image or a stream of events | `http.Response`. The client returns an `http.ClientResponse`: the status, the headers and the bytes |
| The summary, the description and the description of each parameter | The doc comment of the function |

`@skmtc/gen-blood-json` writes the models into the same folder, and this
generator installs it.

### The type of a parameter

A URL and a header hold text. An integer, a boolean and an enum have their
own type. An `enum` with one value, written in the parameter itself, is a
`str`. Every other parameter is a `str`, and the caller writes the text.
Examples are a date, a decimal number, an object, and a list that does not
repeat (`tags=a,b`).

`parameter_values.blood` has the text of each enum of a parameter.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `shop/cakes_api.blood`:

```blood
    /// List the cakes.
    ///
    /// Lists the cakes of the shop, one page at a time.
    ///
    /// Sends a `GET` request to `/cakes`.
    ///
    /// - `flavor`: Only cakes of this flavor.
    /// - `vegan`: Only vegan cakes, or only the others.
    /// - `tags`: Only cakes with each of these tags, with a comma between them.
    /// - `limit`: How many cakes a page has.
    /// - `cursor`: The cursor of the page, from the page before it.
    /// - `x_request_id`: An id that the shop writes to its logs.
    @http.get(path: "/cakes")
    @http.query_params(flavor, vegan, tags, limit, cursor)
    @http.headers(x_request_id: "X-Request-Id")
    fn get_api_cakes(flavor: Option<Flavor>, vegan: Option<bool>, tags: Option<str>, limit: Option<i64>, cursor: Option<str>, x_request_id: Option<str>) -> CakePage
```

From `shop/orders_api.blood`:

```blood
    /// Place an order.
    ///
    /// Places an order for one cake or more.
    ///
    /// Sends a `POST` request to `/orders`.
    ///
    /// - `session`: The session of the customer in the shop.
    @http.post(path: "/orders", status: 201)
    @http.cookies(session)
    @http.body(body)
    fn create_api_orders(session: Option<str>, body: NewOrder) -> Order
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-blood-http/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-blood-http)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Run `blood new <folder>` when you have no Blood package.
2. In the package, run `blood pkg add http`. Put the lines that it prints into
   `package.blood`, and run `blood pkg lock`.
3. Point `basePath` at a folder of your Blood package. The namespace gets
   the name of that folder: `./cake-shop` gives `namespace cake_shop`.
4. Set `settings.parse.intersections` to `"merge"` in `skmtc.config.json`
   when the document has an `allOf`.

## Use the client

`CakesApi.Http.Client` has one field, `base`: the address of the server.
The rest is in layers that your program provides:

| Layer | What it does |
|---|---|
| `http.Client.Host` | Sends requests on the network |
| `http.Client.Bearer(token)` | Adds `Authorization: Bearer …` to each request |
| `http.Client.DefaultHeader(name, value)` | Adds a header to each request, such as an API key |
| `http.Client.Retry(config)`, `http.Client.Redirects(config)` | Tries again, and follows redirects |
| `http.Call.FromClient` | Connects the client of the SDK to the layers before it. It comes last |

In a test, `http.Client.Stub(.empty())` in place of `http.Client.Host`
answers from a list and keeps each request.

`http.Client.Host` refuses `http://` and a local address. For a server on
your computer, give the three layers below in its place:

```blood
provide {
    std.sys.Host,
    http.DnsLookup,
    http.ClientFetch(http.ClientFetchConfig { allow_http: true, allow_private_ips: true }),
    http.Call.FromClient,
} {
    let cakes = CakesApi.Http.Client { base: "http://127.0.0.1:8000" }
    …
}
```

A status outside 200 to 299 is an error, with the status and the body of the
response. A function that returns `http.Response` is the exception.

```blood
let cake = try { cakes.get_api_cakes_cake_id("opera")? } catch {
    http.ClientError.Response { status, body, .. } if status == 404 => {
        let problem = std.json.decode_bytes<Problem>(body)?
        …
    },
    …
}
```

A function that returns `http.Response` gives you every response, also one
with the status 500. Read `status` before you use the body.

The same service is the contract of a server: write a `layer` for
`CakesApi`, and provide it with `CakesApi.Http.App`.

## Limits

- `body` is always an argument that the caller gives, also where the
  document says that it is optional. Blood writes an absent JSON body as
  `null`, and that is not an absent body.
- A path with two parameters between two slashes (`/{from}-{to}.json`) is in
  no service: a route has no form for it.
- `http.Api` refuses a path with a space, `?`, `#` or `*`, and `blood check`
  names the operation. Leave it out with `settings.skip`.
- A function reads the first success response of the document.
- A response that is one JSON string is a `std.json.Value`. A result `str`
  is plain text in `http.Api`, with no JSON read.
- The generator does not read `servers` or `security`. Give the address in
  `base`, and the key in a layer.
- The client does not read the body of an error into its model. Use
  `std.json.decode_bytes`.
- Two parameters that give one Blood name get a number (`id`, `id2`). So
  does a parameter named `body` or `content_type`.
- A model can have the name of a service (`CakesApi`). The service then gets a
  number and a file of that name (`CakesApi2` in `cakes_api2.blood`). The run
  gives a `DUPLICATE_NAME` warning.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-blood-http` copies the source into your
project. The paths, and the name of each service, function and argument, are
in `src/base.ts`. A function is in `src/ApiOperation.ts`, with one class for
each part of it: `ParameterType`, `OperationBody`, `OperationResult` and
`OperationDescription`.
