# @skmtc/gen-rust-reqwest

A Rust SDK for an OpenAPI document, on
[reqwest](https://docs.rs/reqwest) and serde. It writes a service for
each tag, and a typed async method for each operation. A hand-written
client sends each request. The output targets the 2021 edition of Rust or
later.

```rust
let client = ApiClient::new("https://api.example.com");
let pets = PetsApi::new(client.clone());

let pet = pets.get_api_pets_pet_id(7).await?;
let page = pets
    .get_api_pets(
        GetApiPetsQuery { limit: Some(10), ..Default::default() },
        GetApiPetsHeaders::default(),
    )
    .await?;
```

## What it writes

```rust
/// Everything about your pets.
#[derive(Debug, Clone)]
pub struct PetsApi {
    client: ApiClient,
}

impl PetsApi {
    /// The service, which sends its requests with `client`.
    pub fn new(client: ApiClient) -> Self {
        Self { client }
    }
}

impl PetsApi {
    /// Find a pet by its id.
    ///
    /// `GET /pets/{petId}`
    pub async fn get_api_pets_pet_id(&self, pet_id: i64) -> Result<Pet, ApiError> {
        self.client
            .request("GET", "/pets/{petId}")
            .path("petId", &pet_id)
            .fetch()
            .await
    }
}
```

| Part of the document | Rust |
|---|---|
| The first tag of an operation | A service: `pets_api.rs` with `pub struct PetsApi`. An operation with no tag is in `DefaultApi` |
| An operation | An async method of the service, named from its method and path |
| A path parameter | A parameter of the method. The client escapes it and puts it in the path |
| A request body | The parameter `body`. A body that can be absent is an `Option` |
| The query parameters | The fields of a struct beside the service (`GetApiPetsQuery`), which the method takes as `query` |
| The headers | The fields of a second struct (`GetApiPetsHeaders`), which the method takes as `headers` |
| The success response | The value of the result. A response with no body gives `Result<(), ApiError>` |
| Each service and each model | A `pub mod` line and a `pub use` line in the `mod.rs` of the folder |

Each type comes from `@skmtc/gen-rust-serde`, which this generator
installs with it.

A parameters struct derives `Default` when each of its fields can be
absent. A struct with a required field does not, so the compiler asks for
each field.

### The text of a value in a request

The client reads each parameter through serde, so a value has the text
that it has in JSON.

| Value | In a path, a query or a header |
|---|---|
| A string | The string, with no quotes |
| A number, a boolean | As JSON writes it: `7`, `true` |
| An enum of strings | Its value in the document: `in-transit` |
| A field that is `None` | Not sent |
| An array in the query | One parameter for each item: `tags=a&tags=b` |
| An object in the query | One parameter for each property |
| An array in a path or a header | The items with commas between them: `a,b` |

A path parameter is one segment of the path: each character that is not
a letter, a digit, `-`, `.`, `_` or `~` is written as `%XX`.

A body is sent as JSON with the media type of the document, such as
`application/merge-patch+json`. A body that is `None` is not sent.

## Set up a project

1. Add the crates to your `Cargo.toml`. Your code awaits each method, so
   it also needs an async runtime, such as `tokio`.

   ```toml
   [dependencies]
   reqwest = "0.12"
   serde = { version = "1", features = ["derive"] }
   serde_json = "1"
   ```

2. Point `basePath` at a folder below `src`, such as `./src/api`, and
   declare that folder once in your `lib.rs` or `main.rs`:
   `pub mod api;`.
3. Copy `base-files/api_client.rs` into that folder. It holds
   `ApiClient`, `ApiError` and the request that each method builds. This
   code is the same for every document, so the generator does not write
   it. The `mod.rs` of the folder declares it: `pub mod api_client;`.
   Add retries, logging and authentication there.
4. Set `settings.generatedSuffix` to `""` in `skmtc.config.json`. The
   files are then `pets_api.rs`, which is where Rust looks for the module
   `pets_api`. With the default suffix the output compiles too.
5. Set `settings.formatter` to `"rustfmt --edition 2021"`. The generator
   does not wrap a long line, and `rustfmt` does.

## The client

| Call | What it does |
|---|---|
| `ApiClient::new(base_url)` | Makes a client. A clone is cheap, and shares the connections of the first client |
| `ApiClient::with_http(http, base_url)` | Makes a client on your `reqwest::Client`: a timeout, a proxy, and the headers that each request needs, such as `Authorization` |
| `client.request(method, path)` | Starts a request. The generated methods call it |

## Errors

Each method returns `Result<T, ApiError>`:

```rust
match pets.get_api_pets_pet_id(7).await {
    Ok(pet) => println!("{}", pet.name),
    Err(ApiError::Status { status, body }) if status.as_u16() == 404 => {
        // `body` is the body of the response, as the API sent it.
    }
    Err(error) => return Err(error.into()),
}
```

| Variant | When |
|---|---|
| `ApiError::Status { status, body }` | The response has a status outside 200 to 299 |
| `ApiError::Transport(error)` | The request did not reach the server, or its response did not arrive |
| `ApiError::Encode(message)` | A value of the request has no form on the wire. No request is sent |
| `ApiError::Decode(error)` | The body of the response is not the JSON that the document describes |

## Limits

- A request body and a response are JSON. An operation with another body
  or response (a multipart upload, a binary download) gets no method.
- The `style` and `explode` of a parameter are not read. An array and an
  object have the form that is the default of OpenAPI for their place.
  An object in a path or a header gives `ApiError::Encode`.
- A `{name}` in a path that the operation does not declare as a
  parameter stays in the path as it is.
- A cookie parameter is not sent.
- Each argument is a value that the method owns: a path parameter that
  is a string is a `String`, and not a `&str`.
- Two parameters that give one Rust name get a number (`id`, `id2`). So
  does a path parameter named `body`, `query` or `headers`.
- An inline body, response or parameter that is an object or an enum is
  a type beside the service. `@skmtc/gen-rust-serde` names it from its
  place in the document: see the limits in its README. An inline
  parameter gets the number of its place: `PetsGetParameters2`.
- Every name is in one folder. A service and a model of one name (the
  tag `web` beside a model `WebApi`) fail the run with
  `Registered definition mismatch`. Give one of the two another name in
  the document or with an overlay, or change the name in a clone of the
  generator (`src/base.ts`).
- A model named `ApiClient`, `ApiError` or `Result` gets the suffix
  `Model` from `@skmtc/gen-rust-serde`.
- A method name comes from the method and the path
  (`get_api_pets_pet_id`). Clone the generator and change `toMethodName`
  in `src/base.ts` to use other names.
- Every generated file must be in one folder, with `api_client.rs`.

## Change what it writes

`skmtc clone <project> -g @skmtc/gen-rust-reqwest` copies the source
into your project. The names are in `src/base.ts`. Each call of a method
is one class in `src/RequestSteps.ts`. The parameters of a method and
its parameter structs are in `src/MethodParameters.ts`, and the service
is in `src/Service.ts`.
