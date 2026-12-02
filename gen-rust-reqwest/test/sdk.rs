//! The pet store SDK against a fake server: each test calls a generated
//! method, and reads the request that the server got.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::sync::mpsc::{channel, Receiver};
use std::thread;

use sdk::api::pets_api::{GetApiPetsHeaders, GetApiPetsQuery};
use sdk::api::{ApiClient, ApiError, NewPet, PetStatus, PetsApi, StoreApi};

/// What the fake server got.
struct Recorded {
    /// The request line: `GET /pets?limit=2 HTTP/1.1`.
    line: String,
    /// The header lines, in lower case.
    headers: Vec<String>,
    body: String,
}

/// A server that answers one request with `status` and `body`, and a
/// client of it.
fn serve(status: u16, body: &'static str) -> (ApiClient, Receiver<Recorded>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let (sender, receiver) = channel();

    thread::spawn(move || {
        let (stream, _) = listener.accept().unwrap();
        let mut reader = BufReader::new(stream);

        let mut line = String::new();
        reader.read_line(&mut line).unwrap();

        let mut headers = Vec::new();

        loop {
            let mut header = String::new();
            reader.read_line(&mut header).unwrap();

            if header.trim().is_empty() {
                break;
            }

            headers.push(header.trim().to_lowercase());
        }

        let length = headers
            .iter()
            .find_map(|header| header.strip_prefix("content-length: "))
            .map_or(0, |length| length.parse::<usize>().unwrap());

        let mut content = vec![0; length];
        reader.read_exact(&mut content).unwrap();

        let response = format!(
            "HTTP/1.1 {status} X\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
            body.len()
        );

        reader.get_mut().write_all(response.as_bytes()).unwrap();

        sender
            .send(Recorded {
                line: line.trim().to_string(),
                headers,
                body: String::from_utf8(content).unwrap(),
            })
            .unwrap();
    });

    (ApiClient::new(format!("http://{address}/")), receiver)
}

#[tokio::test]
async fn a_path_parameter_is_in_the_path_and_the_response_is_a_model() {
    let (client, requests) = serve(200, r#"{"id": 7, "name": "Rex", "status": "sold"}"#);

    let pet = PetsApi::new(client).get_api_pets_pet_id(7).await.unwrap();

    assert_eq!(requests.recv().unwrap().line, "GET /pets/7 HTTP/1.1");
    assert_eq!((pet.id, pet.name.as_str()), (7, "Rex"));
    assert_eq!(pet.status, Some(PetStatus::Sold));
}

#[tokio::test]
async fn a_query_parameter_and_a_header_are_sent_and_an_absent_one_is_not() {
    let (client, requests) = serve(200, r#"[{"id": 1, "name": "Rex"}]"#);

    let pets = PetsApi::new(client)
        .get_api_pets(
            GetApiPetsQuery {
                limit: None,
                status: Some(PetStatus::Available),
            },
            GetApiPetsHeaders {
                x_request_id: Some("abc".to_string()),
            },
        )
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "GET /pets?status=available HTTP/1.1");
    assert!(request.headers.contains(&"x-request-id: abc".to_string()));
    assert_eq!(pets.len(), 1);
}

#[tokio::test]
async fn parameters_with_no_value_send_no_query_and_no_header() {
    let (client, requests) = serve(200, "[]");

    PetsApi::new(client)
        .get_api_pets(GetApiPetsQuery::default(), GetApiPetsHeaders::default())
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "GET /pets HTTP/1.1");
    assert!(!request.headers.iter().any(|header| header.starts_with("x-request-id")));
    assert!(!request.headers.iter().any(|header| header.starts_with("content-type")));
}

#[tokio::test]
async fn a_body_is_sent_as_json() {
    let (client, requests) = serve(201, r#"{"id": 2, "name": "Tom"}"#);

    let pet = PetsApi::new(client)
        .create_api_pets(NewPet {
            name: "Tom".to_string(),
            status: None,
            owner_name: None,
        })
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "POST /pets HTTP/1.1");
    assert!(request.headers.contains(&"content-type: application/json".to_string()));
    assert_eq!(request.body, r#"{"name":"Tom"}"#);
    assert_eq!(pet.id, 2);
}

#[tokio::test]
async fn a_response_with_no_body_gives_no_value() {
    let (client, requests) = serve(204, "");

    PetsApi::new(client).delete_api_pets_pet_id(7).await.unwrap();

    assert_eq!(requests.recv().unwrap().line, "DELETE /pets/7 HTTP/1.1");
}

#[tokio::test]
async fn an_inline_response_is_a_struct() {
    let (client, _requests) = serve(200, r#"{"total": 3, "byStatus": {"sold": 2}}"#);

    let inventory = StoreApi::new(client).get_api_store_inventory().await.unwrap();

    assert_eq!(inventory.total, 3);
    assert_eq!(inventory.by_status.unwrap()["sold"], 2);
}

#[tokio::test]
async fn a_status_that_is_not_a_success_is_an_error_with_the_body() {
    let (client, _requests) = serve(404, r#"{"message": "no such pet"}"#);

    let error = PetsApi::new(client).get_api_pets_pet_id(7).await.unwrap_err();

    match error {
        ApiError::Status { status, body } => {
            assert_eq!(status.as_u16(), 404);
            assert_eq!(body, r#"{"message": "no such pet"}"#);
        }
        other => panic!("got the error {other}"),
    }
}

#[tokio::test]
async fn a_response_that_is_not_the_model_is_a_decode_error() {
    let (client, _requests) = serve(200, r#"{"id": "seven"}"#);

    let error = PetsApi::new(client).get_api_pets_pet_id(7).await.unwrap_err();

    assert!(matches!(error, ApiError::Decode(_)), "got the error {error}");
}
