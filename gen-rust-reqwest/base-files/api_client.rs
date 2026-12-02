//! The client of the API: the part of the SDK that is the same for every
//! document. It is written by hand, and the generated services call it.
//!
//! Copy this file into the folder of the generated files, as
//! `api_client.rs`, and change it as your project needs.

use std::fmt;

use reqwest::header::{HeaderName, HeaderValue, CONTENT_TYPE};
use reqwest::{Method, StatusCode};
use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_json::Value;

/// What a call of the API can fail with.
#[derive(Debug)]
pub enum ApiError {
    /// The request did not reach the server, or its response did not arrive.
    Transport(reqwest::Error),
    /// The server answered with a status that is not a success.
    Status {
        status: StatusCode,
        /// The body of the response, as text.
        body: String,
    },
    /// A value of the request has no form on the wire.
    Encode(String),
    /// The body of the response is not the JSON that the document describes.
    Decode(serde_json::Error),
}

impl fmt::Display for ApiError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ApiError::Transport(error) => write!(formatter, "the request failed: {error}"),
            ApiError::Status { status, body } => {
                write!(formatter, "the server answered {status}: {body}")
            }
            ApiError::Encode(message) => write!(formatter, "cannot send the request: {message}"),
            ApiError::Decode(error) => write!(formatter, "cannot read the response: {error}"),
        }
    }
}

impl std::error::Error for ApiError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            ApiError::Transport(error) => Some(error),
            ApiError::Decode(error) => Some(error),
            ApiError::Status { .. } | ApiError::Encode(_) => None,
        }
    }
}

impl From<reqwest::Error> for ApiError {
    fn from(error: reqwest::Error) -> Self {
        ApiError::Transport(error)
    }
}

/// The client of the API. Each service holds one.
///
/// A clone is cheap, and shares the connections of the first client.
#[derive(Debug, Clone)]
pub struct ApiClient {
    http: reqwest::Client,
    base_url: String,
}

impl ApiClient {
    /// A client of the API at `base_url`.
    pub fn new(base_url: impl Into<String>) -> Self {
        Self::with_http(reqwest::Client::new(), base_url)
    }

    /// A client that sends its requests with `http`. Give `http` the
    /// headers that each request needs, such as `Authorization`, with
    /// `reqwest::ClientBuilder::default_headers`.
    pub fn with_http(http: reqwest::Client, base_url: impl Into<String>) -> Self {
        Self {
            http,
            base_url: base_url.into().trim_end_matches('/').to_string(),
        }
    }

    /// Starts a request. `path` is the path of the operation as the
    /// document writes it: `/pets/{petId}`.
    pub fn request(&self, method: &str, path: &str) -> ApiRequest {
        ApiRequest {
            http: self.http.clone(),
            method: method.to_string(),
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
pub struct ApiRequest {
    http: reqwest::Client,
    method: String,
    url: String,
    query: Vec<(String, String)>,
    headers: Vec<(String, String)>,
    body: Option<(String, Vec<u8>)>,
    error: Option<ApiError>,
}

impl ApiRequest {
    /// Puts a value in the place of `{name}` in the path. The value is
    /// escaped, so it is one segment of the path.
    pub fn path(mut self, name: &str, value: &impl Serialize) -> Self {
        match to_wire(value).and_then(|wire| to_text(name, wire)) {
            Ok(text) => {
                self.url = self.url.replace(&format!("{{{name}}}"), &escape_segment(&text));
            }
            Err(error) => self.fail(error),
        }

        self
    }

    /// Adds each field of `parameters` to the query. A field that is
    /// `None` is left out, and an array gives one parameter for each item.
    pub fn query(mut self, parameters: &impl Serialize) -> Self {
        match to_wire(parameters).and_then(to_pairs) {
            Ok(pairs) => self.query.extend(pairs),
            Err(error) => self.fail(error),
        }

        self
    }

    /// Sets a header for each field of `parameters`. A field that is
    /// `None` is left out, and an array is its items with commas between.
    pub fn headers(mut self, parameters: &impl Serialize) -> Self {
        match to_wire(parameters).and_then(to_fields) {
            Ok(fields) => self.headers.extend(fields),
            Err(error) => self.fail(error),
        }

        self
    }

    /// Sets the body of the request: `body` as JSON, sent as `content_type`.
    /// A body that is `None` is not sent.
    pub fn body(mut self, content_type: &str, body: &impl Serialize) -> Self {
        match serde_json::to_vec(body) {
            Ok(bytes) if bytes == b"null" => {}
            Ok(bytes) => self.body = Some((content_type.to_string(), bytes)),
            Err(error) => self.fail(ApiError::Encode(error.to_string())),
        }

        self
    }

    /// Sends the request, and reads the JSON of the response.
    pub async fn fetch<T: DeserializeOwned>(self) -> Result<T, ApiError> {
        let bytes = self.execute().await?;

        serde_json::from_slice(&bytes).map_err(ApiError::Decode)
    }

    /// Sends the request, and reads no value from the response.
    pub async fn send(self) -> Result<(), ApiError> {
        self.execute().await.map(|_| ())
    }

    /// Keeps the first error of the request.
    fn fail(&mut self, error: ApiError) {
        self.error.get_or_insert(error);
    }

    async fn execute(self) -> Result<Vec<u8>, ApiError> {
        if let Some(error) = self.error {
            return Err(error);
        }

        let method = Method::from_bytes(self.method.as_bytes())
            .map_err(|error| ApiError::Encode(error.to_string()))?;

        let mut request = self.http.request(method, &self.url).query(&self.query);

        for (name, value) in &self.headers {
            let name = HeaderName::from_bytes(name.as_bytes())
                .map_err(|error| ApiError::Encode(error.to_string()))?;
            let value = HeaderValue::from_str(value)
                .map_err(|error| ApiError::Encode(error.to_string()))?;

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
            Err(ApiError::Status {
                status,
                body: String::from_utf8_lossy(&bytes).into_owned(),
            })
        }
    }
}

/// A value of a request as JSON, which has one form for each Rust type.
fn to_wire(value: &impl Serialize) -> Result<Value, ApiError> {
    serde_json::to_value(value).map_err(|error| ApiError::Encode(error.to_string()))
}

/// The text of one value: a string with no quotes, a number or a boolean
/// as JSON writes it, and the items of an array with commas between.
fn to_text(name: &str, value: Value) -> Result<String, ApiError> {
    match value {
        Value::String(text) => Ok(text),
        Value::Number(number) => Ok(number.to_string()),
        Value::Bool(flag) => Ok(flag.to_string()),
        Value::Array(items) => items
            .into_iter()
            .map(|item| to_text(name, item))
            .collect::<Result<Vec<_>, _>>()
            .map(|texts| texts.join(",")),
        Value::Null | Value::Object(_) => Err(ApiError::Encode(format!(
            "the parameter '{name}' is null or an object, which has no text form"
        ))),
    }
}

/// The fields of a parameters struct that are not `None`.
fn to_entries(parameters: Value) -> Result<Vec<(String, Value)>, ApiError> {
    match parameters {
        Value::Object(fields) => Ok(fields
            .into_iter()
            .filter(|(_, value)| !value.is_null())
            .collect()),
        _ => Err(ApiError::Encode(
            "the parameters of a request are a struct".to_string(),
        )),
    }
}

/// The parameters of a query. An array gives one parameter for each
/// item, and an object gives one for each of its properties, which is
/// what the document means when it sets no `style`.
fn to_pairs(parameters: Value) -> Result<Vec<(String, String)>, ApiError> {
    let mut pairs = Vec::new();

    for (name, value) in to_entries(parameters)? {
        match value {
            Value::Array(items) => {
                for item in items {
                    pairs.push((name.clone(), to_text(&name, item)?));
                }
            }
            Value::Object(properties) => {
                for (key, property) in properties {
                    let text = to_text(&key, property)?;
                    pairs.push((key, text));
                }
            }
            scalar => {
                let text = to_text(&name, scalar)?;
                pairs.push((name, text));
            }
        }
    }

    Ok(pairs)
}

/// The headers of a request.
fn to_fields(parameters: Value) -> Result<Vec<(String, String)>, ApiError> {
    to_entries(parameters)?
        .into_iter()
        .map(|(name, value)| to_text(&name, value).map(|text| (name, text)))
        .collect()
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
