//! The wire SDK against a fake server: each value of a request in its
//! form on the wire.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::sync::mpsc::{channel, Receiver};
use std::thread;

use sdk::api::operations::ThingsThingNamePartsTypePatchParameters6;
use sdk::api::types::{PartType, Thing};
use sdk::api::{Client, Error};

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
fn serve(status: u16, body: &'static str) -> (Client, Receiver<Recorded>) {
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

    (Client::new(&format!("http://{address}")), receiver)
}

fn thing() -> Thing {
    Thing {
        name: "cart".to_string(),
        size: None,
    }
}

#[tokio::test]
async fn each_value_has_its_form_on_the_wire() {
    let (client, requests) = serve(200, r#"{"name": "cart"}"#);

    client
        .patch_api_things_thing_name_parts_type(
            "a/b c".to_string(),
            PartType::Wheel,
            vec!["red".to_string(), "big one".to_string()],
            Some(20),
            Some(true),
            None,
            Some(ThingsThingNamePartsTypePatchParameters6::CreatedAt),
            Some(0.1),
            Some(vec![1, 2]),
            Some(thing()),
        )
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    // The path parameter is one segment, and the enum is its value in the
    // document. An array gives one query parameter for each item. The
    // trap: an `f32` that is read as an `f64` is `0.10000000149011612`.
    assert_eq!(
        request.line,
        "PATCH /things/a%2Fb%20c/parts/wheel?tags=red&tags=big+one&page%5Bsize%5D=20&dry_run=true&sort=created-at&ratio=0.1 HTTP/1.1"
    );
    assert!(request.headers.contains(&"x-trace: 1,2".to_string()));
    assert!(request
        .headers
        .contains(&"content-type: application/merge-patch+json".to_string()));
    assert_eq!(request.body, r#"{"name":"cart"}"#);
}

#[tokio::test]
async fn a_body_that_is_absent_is_not_sent() {
    let (client, requests) = serve(200, r#"{"name": "cart"}"#);

    client
        .patch_api_things_thing_name_parts_type(
            "cart".to_string(),
            PartType::Door,
            Vec::new(),
            None,
            None,
            None,
            None,
            None,
            None,
            None,
        )
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "PATCH /things/cart/parts/door HTTP/1.1");
    assert!(!request.headers.iter().any(|header| header.starts_with("content-type")));
    assert_eq!(request.body, "");
}

#[tokio::test]
async fn a_second_success_response_with_no_body_is_not_read() {
    // The limit that the README states: the method reads the JSON of the
    // first success response, and a `204` has none.
    let (client, _requests) = serve(204, "");

    let result = client.create_api_things_thing_name("cart".to_string()).await;

    assert!(matches!(result, Err(Error::InvalidResponsePayload(_))));
}

#[tokio::test]
async fn the_body_of_an_error_response_is_read_as_a_model() {
    let (client, _requests) = serve(409, r#"{"name": "cart"}"#);

    let error = client
        .create_api_things_thing_name("cart".to_string())
        .await
        .unwrap_err();

    assert_eq!(error.status().map(|status| status.as_u16()), Some(409));
    assert_eq!(error.error_body::<Thing>().map(|thing| thing.name), Some("cart".to_string()));
    // A body that is not the JSON of the model gives no value.
    assert!(error.error_body::<Vec<Thing>>().is_none());
}

#[tokio::test]
async fn an_operation_with_no_tag_is_a_method_of_the_client() {
    let (client, requests) = serve(204, "");

    client
        .update_api_things(vec![thing()])
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "PUT /things HTTP/1.1");
    assert_eq!(request.body, r#"[{"name":"cart"}]"#);
}
