# @skmtc/gen-rust-reqwest

A Rust SDK for an OpenAPI document, on
[reqwest](https://docs.rs/reqwest) and serde. It writes a typed async
method of one `Client` for each operation. A hand-written file has the
client and sends each request. The output targets the 2021 edition of
Rust or later.

```rust
let client = Client::new("https://api.example.com");

let pet = client.get_api_pets_pet_id(7).await?;
let page = client.get_api_pets(Some(10), None, None).await?;
```

## What it writes

```rust
use super::client;
use super::types::new_pet::NewPet;
use super::types::pet::Pet;
use super::types::pet_status::PetStatus;

#[allow(clippy::too_many_arguments)]
impl client::Client {
    /// List the pets.
    ///
    /// Sends a `GET` request to `/pets`.
    ///
    /// Arguments:
    /// - `limit`: How many pets to return.
    pub async fn get_api_pets(&self, limit: Option<i64>, status: Option<PetStatus>, x_request_id: Option<String>) -> client::Result<Vec<Pet>> {
        self.request(reqwest::Method::GET, "/pets")
            .query("limit", limit)
            .query("status", status)
            .header("X-Request-Id", x_request_id)
            .fetch()
            .await
    }

    /// Add a pet.
    ///
    /// Sends a `POST` request to `/pets`.
    pub async fn create_api_pets(&self, body: NewPet) -> client::Result<Pet> {
        self.request(reqwest::Method::POST, "/pets")
            .body("application/json", body)
            .fetch()
            .await
    }
}
```

| Part of the document | Rust |
|---|---|
| An operation | An async method of `Client`, named from its method and path |
| A path parameter | An argument of the method. The request escapes it and puts it in the path |
| A query parameter, a header | An argument of the method. One that is not required is an `Option`, and `None` is not sent |
| A request body | The last argument, `body`. A body that can be absent or `null` is an `Option`, and `None` is not sent |
| The success response | The value of the result: the JSON of the first success response of the document. A response with no body gives `client::Result<()>` |
| The summary, the description and the description of each parameter | The doc comment of the method |

The arguments of a method are in one order: the parameters of the path,
of the query and of the headers, and then the body.

The generated files are in three places below `basePath`:

| File | What it has |
|---|---|
| `operations.rs` | The methods: one `impl` block of the client |
| `types/` | The models, one file for each. `@skmtc/gen-rust-serde` writes them, and this generator installs it |
| `mod.rs` | A `pub mod` line for `client`, `operations` and `types`, and `pub use client::{Client, Error};` |

A generated file reads the client through its module (`client::Client`,
`client::Result`). A model of the document can thus have any name:
`types::Error` and `types::Client` are not the `Error` and the `Client`
of the SDK.

### The text of a value in a request

The request reads each value through serde, so a value has the text
that it has in JSON.

| Value | In a path, a query or a header |
|---|---|
| A string | The string, with no quotes |
| A number, a boolean | As JSON writes it: `7`, `true` |
| An enum of strings | Its value in the document: `in-transit` |
| A value that is `None` | Not sent |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An object in the query | One parameter for each property |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter is one segment of the path. The request writes each
character as `%XX`, but not a letter, a digit, `-`, `.`, `_` or `~`.

The request sends a body as JSON with the media type of the document,
such as `application/merge-patch+json`. It sends no body for `None`.
Each request asks for `application/json`.

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` and `createOrder`,
so you can compare generators. This generator names a method from its method
and path: `get_api_cakes` and `create_api_orders`.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

From `api/operations.rs`:

```rust
    pub async fn get_api_cakes(&self, flavor: Option<Flavor>, vegan: Option<bool>, tags: Option<Vec<String>>, limit: Option<i64>, cursor: Option<String>, x_request_id: Option<String>) -> client::Result<CakePage> {
        self.request(reqwest::Method::GET, "/cakes")
            .query("flavor", flavor)
            .query("vegan", vegan)
            .query("tags", tags)
            .query("limit", limit)
            .query("cursor", cursor)
            .header("X-Request-Id", x_request_id)
            .fetch()
            .await
    }
```

From `api/operations.rs`:

```rust
    pub async fn create_api_orders(&self, body: NewOrder) -> client::Result<Order> {
        self.request(reqwest::Method::POST, "/orders")
            .body("application/json", body)
            .fetch()
            .await
    }
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-rust-reqwest/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-rust-reqwest)
shows what this generator writes for each OpenAPI edge case.

## Set up a project

1. Add the crates to your `Cargo.toml`. Your code awaits each method, so
   it also needs an async runtime, such as `tokio`.

   ```toml
   [dependencies]
   reqwest = "0.12"
   serde = { version = "1", features = ["derive"] }
   serde_json = "1"
   ```

2. Point `basePath` at a folder below `src`, such as `./src/api`.
   Declare that folder once in your `lib.rs` or `main.rs`:
   `pub mod api;`.
3. Copy `base-files/client.rs` into that folder. It holds `Client`,
   `Error`, `Result` and the request that each method builds. This code
   is the same for every document, so the generator does not write it.
   The `mod.rs` of the folder declares it: `pub mod client;`. Add
   retries, logging and a timeout there.
4. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. The
   file is then `operations.rs`, which is where Rust looks for the module
   `operations`. With the default suffix the output compiles too.
5. Skmtc has no formatter for Rust. To format the output, run your
   formatter on it after `skmtc generate`, for example
   `rustfmt --edition 2021`. The generator does not wrap a long line, and
   `rustfmt` does.

## The client

| Call | What it does |
|---|---|
| `Client::new(base_url)` | Makes a client. A clone is cheap, and shares the connections of the first client |
| `Client::new_with_client(base_url, client)` | Makes a client on your `reqwest::Client`: a timeout, a proxy, and the headers that each request needs, such as `Authorization` |
| `client.request(method, path)` | Starts a request. The generated methods call it |

A request has one method for each place of a value: `path`, `query`,
`header` and `body`. `fetch` sends the request and reads the JSON of the
response, and `send` reads no value.

## Errors

Each method returns `client::Result<T>`, which is
`Result<T, client::Error>`:

```rust
match client.get_api_pets_pet_id(7).await {
    Ok(pet) => println!("{}", pet.name),
    Err(Error::ErrorResponse { status, body }) if status.as_u16() == 404 => {
        // `body` is the body of the response, as the API sent it.
    }
    Err(error) => return Err(error.into()),
}
```

| Variant | When |
|---|---|
| `Error::InvalidRequest(message)` | A value of the request has no form on the wire. No request is sent |
| `Error::Communication(error)` | The request did not reach the server, or its response did not arrive |
| `Error::ErrorResponse { status, body }` | The response has a status outside 200 to 299 |
| `Error::InvalidResponsePayload(error)` | The body of the response is not the JSON that the document describes |

`error.status()` gives the status of the response, when the server sent
one. `error.error_body::<E>()` reads the body of an error response as
the model `E` that the document gives for the status. It gives `None`
for each other error, and for a body that is not the JSON of `E`.

## Limits

- A request body and a response are JSON. An operation with another body
  or response (a multipart upload, a binary download) gets no method.
  An operation with the method `QUERY` of OpenAPI 3.2 gets none too:
  reqwest has no constant for it.
- The body of an error response is text. The document gives a model for
  the status, but the method does not read the body into it. Call
  `error.error_body::<E>()` with that model.
- A method reads the first success response of the document. The server
  can answer with another success status that has no body (a `204`
  beside a `200`). When the first response is JSON, the method then
  returns `Error::InvalidResponsePayload`.
- The method sends no body for `None`. This is also so when the
  document has a required body that can be `null`. The method cannot
  send `null` as a body.
- `Client::new` calls `reqwest::Client::new()`, which panics when the
  TLS backend does not load. To get the error as a value, build the
  `reqwest::Client` with `reqwest::Client::builder().build()` and give it
  to `Client::new_with_client`.
- The generator does not read the `style` and `explode` of a parameter.
  An array and an object have the form that is the default of OpenAPI
  for their place. An object in a path or a header gives
  `Error::InvalidRequest`.
- A path can have a `{name}` that the operation does not declare as a
  parameter. It stays in the path as it is.
- A method does not send a cookie parameter.
- Each argument is a value that the method owns. A path parameter that
  is a string is a `String`, and not a `&str`. The method gives the
  value to the request.
- A method has one argument for each parameter, with no limit. The
  `impl` block has `#[allow(clippy::too_many_arguments)]`, so
  `cargo clippy` gives no warning for a method with more than seven.
- Two parameters that give one Rust name get a number (`id`, `id2`). So
  does a parameter named `body`.
- The parser makes an inline body, response or parameter that is an
  object, an enum or a union a model. It is in `types`, as each
  component is. Its name comes from the operation and the place: the
  response of `GET /store/inventory` is `GetApiStoreInventoryResponse`,
  and the parameter `sort` of a `PATCH` is `…SortParam`. A body that the
  client cannot send, such as a multipart body, is a model too.
- The parser leaves a string with an `enum` of one value in place. A
  parameter that is such a string has an enum in the file of the
  client, with a long name from its place:
  `PathsPets…GetParameters0Schema`. Make the string a component to
  give it a name.
- A method name comes from the method and the path
  (`get_api_pets_pet_id`). Two paths that differ only by signs or by
  case give one name. Examples are `/orders` and `/orders.`, and
  `/a.changeStage` and `/a.change_stage`. Both get a method, the second one
  has a number (`get_api_orders2`), and the run gives a `DUPLICATE_NAME`
  warning. Clone the generator and change `toIdentifierName` of
  `ClientMethodBase` in `src/base.ts` to use other names.
- `rustdoc` reads a doc comment as Markdown: see the limits of
  `@skmtc/gen-rust-serde`. The description of an argument is one line
  of the list `Arguments:`, so its lines join with a space. A code block
  or a list in that description does not stay as it is.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-rust-reqwest` copies the source
into your project. The paths, the names of the client, and the name of
each method and of each parameter are in `src/base.ts`. The method is in
`src/ClientMethod.ts`, and its comment in `src/MethodDescription.ts`.
The request of a method is in `src/ClientRequest.ts`, with one field for
each part. Each call of the request is one class in
`src/RequestSteps.ts`. The block that holds the methods is in
`src/ClientMethods.ts`.
