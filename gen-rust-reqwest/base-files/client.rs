//! The client of the API: the part of the SDK that is the same for every
//! document. It is written by hand, and the generated methods call it.
//!
//! Copy this file into the folder of the generated files, as `client.rs`,
//! and change it as your project needs.

use std::fmt;

use reqwest::header::{HeaderName, HeaderValue, ACCEPT, CONTENT_TYPE};
use reqwest::{Method, StatusCode};
use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_json::Value;

/// What a call of the API can fail with.
#[derive(Debug)]
pub enum Error {
    /// A value of the request has no form on the wire. No request was sent.
    InvalidRequest(String),
    /// The request did not reach the server, or its response did not arrive.
    Communication(reqwest::Error),
    /// The server answered with a status that is not a success.
    ErrorResponse {
        status: StatusCode,
        /// The body of the response, as text.
        body: String,
    },
    /// The body of the response is not the JSON that the document describes.
    InvalidResponsePayload(serde_json::Error),
}

impl Error {
    /// The status of the response, when the server sent one.
    pub fn status(&self) -> Option<StatusCode> {
        match self {
            Error::ErrorResponse { status, .. } => Some(*status),
            Error::Communication(error) => error.status(),
            Error::InvalidRequest(_) | Error::InvalidResponsePayload(_) => None,
        }
    }

    /// The body of an error response as `E`: the model that the document
    /// gives for the status. It is `None` for each other error, and for a
    /// body that is not the JSON of `E`.
    pub fn error_body<E: DeserializeOwned>(&self) -> Option<E> {
        match self {
            Error::ErrorResponse { body, .. } => serde_json::from_str(body).ok(),
            _ => None,
        }
    }
}

impl fmt::Display for Error {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::InvalidRequest(message) => write!(formatter, "invalid request: {message}"),
            Error::Communication(error) => write!(formatter, "communication error: {error}"),
            Error::ErrorResponse { status, body } => {
                write!(formatter, "error response {status}: {body}")
            }
            Error::InvalidResponsePayload(error) => {
                write!(formatter, "invalid response payload: {error}")
            }
        }
    }
}

impl std::error::Error for Error {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Error::Communication(error) => Some(error),
            Error::InvalidResponsePayload(error) => Some(error),
            Error::InvalidRequest(_) | Error::ErrorResponse { .. } => None,
        }
    }
}

impl From<reqwest::Error> for Error {
    fn from(error: reqwest::Error) -> Self {
        Error::Communication(error)
    }
}

/// The result of a call of the API.
pub type Result<T> = std::result::Result<T, Error>;

/// The client of the API. The generated files give it one method for each
/// operation of the document.
///
/// A clone is cheap, and shares the connections of the first client.
#[derive(Debug, Clone)]
pub struct Client {
    base_url: String,
    client: reqwest::Client,
}

impl Client {
    /// A client of the API at `base_url`.
    pub fn new(base_url: &str) -> Self {
        Self::new_with_client(base_url, reqwest::Client::new())
    }

    /// A client that sends its requests with `client`. Give `client` the
    /// headers that each request needs, such as `Authorization`, with
    /// `reqwest::ClientBuilder::default_headers`.
    pub fn new_with_client(base_url: &str, client: reqwest::Client) -> Self {
        Self {
            base_url: base_url.trim_end_matches('/').to_string(),
            client,
        }
    }

    /// Starts a request. `path` is the path of the operation as the
    /// document writes it: `/pets/{petId}`.
    pub fn request(&self, method: Method, path: &str) -> Request {
        Request {
            client: self.client.clone(),
            method,
            url: format!("{}{}", self.base_url, path),
            query: Vec::new(),
            headers: Vec::new(),
            body: None,
            error: None,
        }
    }
}

/// One request. A step that cannot write its value keeps the error, and
/// `fetch` or `send` returns it: no request is sent.
#[derive(Debug)]
pub struct Request {
    client: reqwest::Client,
    method: Method,
    url: String,
    query: Vec<(String, String)>,
    headers: Vec<(String, String)>,
    body: Option<(String, Vec<u8>)>,
    error: Option<Error>,
}

impl Request {
    /// Puts a value in the place of `{name}` in the path. The value is
    /// escaped, so it is one segment of the path.
    pub fn path(mut self, name: &str, value: impl Serialize) -> Self {
        match to_wire(&value).and_then(|wire| to_text(name, wire)) {
            Ok(text) => {
                self.url = self
                    .url
                    .replace(&format!("{{{name}}}"), &escape_segment(&text));
            }
            Err(error) => self.fail(error),
        }

        self
    }

    /// Adds a parameter to the query. A value that is `None` is left out.
    /// An array gives one parameter for each item, and an object gives one
    /// for each of its properties, which is what the document means when
    /// it sets no `style`.
    pub fn query(mut self, name: &str, value: impl Serialize) -> Self {
        match to_wire(&value).and_then(|wire| to_pairs(name, wire)) {
            Ok(pairs) => self.query.extend(pairs),
            Err(error) => self.fail(error),
        }

        self
    }

    /// Sets a header. A value that is `None` is left out, and an array is
    /// its items with commas between.
    pub fn header(mut self, name: &str, value: impl Serialize) -> Self {
        match to_wire(&value) {
            Ok(Value::Null) => {}
            Ok(wire) => match to_text(name, wire) {
                Ok(text) => self.headers.push((name.to_string(), text)),
                Err(error) => self.fail(error),
            },
            Err(error) => self.fail(error),
        }

        self
    }

    /// Sets the body of the request: `body` as JSON, sent as `content_type`.
    /// A body that is `None` is not sent.
    pub fn body(mut self, content_type: &str, body: impl Serialize) -> Self {
        match serde_json::to_vec(&body) {
            Ok(bytes) if bytes == b"null" => {}
            Ok(bytes) => self.body = Some((content_type.to_string(), bytes)),
            Err(error) => self.fail(Error::InvalidRequest(error.to_string())),
        }

        self
    }

    /// Sends the request, and reads the JSON of the response.
    pub async fn fetch<T: DeserializeOwned>(self) -> Result<T> {
        let bytes = self.execute().await?;

        serde_json::from_slice(&bytes).map_err(Error::InvalidResponsePayload)
    }

    /// Sends the request, and reads no value from the response.
    pub async fn send(self) -> Result<()> {
        self.execute().await.map(|_| ())
    }

    /// Keeps the first error of the request.
    fn fail(&mut self, error: Error) {
        self.error.get_or_insert(error);
    }

    async fn execute(self) -> Result<Vec<u8>> {
        if let Some(error) = self.error {
            return Err(error);
        }

        let mut request = self
            .client
            .request(self.method, &self.url)
            .query(&self.query)
            .header(ACCEPT, "application/json");

        for (name, value) in &self.headers {
            let name = HeaderName::from_bytes(name.as_bytes())
                .map_err(|error| Error::InvalidRequest(error.to_string()))?;
            let value = HeaderValue::from_str(value)
                .map_err(|error| Error::InvalidRequest(error.to_string()))?;

            request = request.header(name, value);
        }

        if let Some((content_type, bytes)) = self.body {
            request = request.header(CONTENT_TYPE, content_type).body(bytes);
        }

        let response = request.send().await?;
        let status = response.status();
        let bytes = response.bytes().await?;

        if status.is_success() {
            Ok(bytes.to_vec())
        } else {
            Err(Error::ErrorResponse {
                status,
                body: String::from_utf8_lossy(&bytes).into_owned(),
            })
        }
    }
}

/// A value of a request as JSON, which has one form for each Rust type.
///
/// The value is written as JSON text and read again. `serde_json::to_value`
/// would keep an `f32` as an `f64`, and `0.1` would then be sent as
/// `0.10000000149011612`.
fn to_wire(value: &impl Serialize) -> Result<Value> {
    serde_json::to_vec(value)
        .and_then(|bytes| serde_json::from_slice(&bytes))
        .map_err(|error| Error::InvalidRequest(error.to_string()))
}

/// The text of one value: a string with no quotes, a number or a boolean
/// as JSON writes it, and the items of an array with commas between.
fn to_text(name: &str, value: Value) -> Result<String> {
    match value {
        Value::String(text) => Ok(text),
        Value::Number(number) => Ok(number.to_string()),
        Value::Bool(flag) => Ok(flag.to_string()),
        Value::Array(items) => items
            .into_iter()
            .map(|item| to_text(name, item))
            .collect::<Result<Vec<_>>>()
            .map(|texts| texts.join(",")),
        Value::Null | Value::Object(_) => Err(Error::InvalidRequest(format!(
            "the parameter '{name}' is null or an object, which has no text form"
        ))),
    }
}

/// The parameters that one value of a query gives.
fn to_pairs(name: &str, value: Value) -> Result<Vec<(String, String)>> {
    match value {
        Value::Null => Ok(Vec::new()),
        Value::Array(items) => items
            .into_iter()
            .map(|item| to_text(name, item).map(|text| (name.to_string(), text)))
            .collect(),
        Value::Object(properties) => properties
            .into_iter()
            .map(|(key, property)| to_text(&key, property).map(|text| (key, text)))
            .collect(),
        scalar => to_text(name, scalar).map(|text| vec![(name.to_string(), text)]),
    }
}

/// A value as one segment of a path: each byte that is not a letter, a
/// digit, `-`, `.`, `_` or `~` is written as `%XX`.
fn escape_segment(text: &str) -> String {
    text.bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                char::from(byte).to_string()
            }
            _ => format!("%{byte:02X}"),
        })
        .collect()
}
