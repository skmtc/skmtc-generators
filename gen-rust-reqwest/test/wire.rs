//! The wire SDK against a fake server: each value of a request in its
//! form on the wire.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::sync::mpsc::{channel, Receiver};
use std::thread;

use sdk::api::things_api::{
    ThingsThingNamePartsTypePatchParameters6, PatchApiThingsThingNamePartsTypeHeaders,
    PatchApiThingsThingNamePartsTypeQuery,
};
use sdk::api::{ApiClient, DefaultApi, PartType, Thing, ThingsApi};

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

    (ApiClient::new(format!("http://{address}")), receiver)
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

    ThingsApi::new(client)
        .patch_api_things_thing_name_parts_type(
            "a/b c".to_string(),
            PartType::Wheel,
            Some(thing()),
            PatchApiThingsThingNamePartsTypeQuery {
                tags: vec!["red".to_string(), "big one".to_string()],
                page_size: Some(20),
                dry_run: Some(true),
                dry_run2: None,
                sort: Some(ThingsThingNamePartsTypePatchParameters6::CreatedAt),
            },
            PatchApiThingsThingNamePartsTypeHeaders {
                x_trace: Some(vec![1, 2]),
            },
        )
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    // The path parameter is one segment, and the enum is its value in the
    // document. An array gives one query parameter for each item.
    assert_eq!(
        request.line,
        "PATCH /things/a%2Fb%20c/parts/wheel?dry_run=true&page%5Bsize%5D=20&sort=created-at&tags=red&tags=big+one HTTP/1.1"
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

    ThingsApi::new(client)
        .patch_api_things_thing_name_parts_type(
            "cart".to_string(),
            PartType::Door,
            None,
            PatchApiThingsThingNamePartsTypeQuery {
                tags: Vec::new(),
                page_size: None,
                dry_run: None,
                dry_run2: None,
                sort: None,
            },
            PatchApiThingsThingNamePartsTypeHeaders::default(),
        )
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "PATCH /things/cart/parts/door HTTP/1.1");
    assert!(!request.headers.iter().any(|header| header.starts_with("content-type")));
    assert_eq!(request.body, "");
}

#[tokio::test]
async fn an_operation_with_no_tag_is_in_the_default_service() {
    let (client, requests) = serve(204, "");

    DefaultApi::new(client)
        .update_api_things(vec![thing()])
        .await
        .unwrap();

    let request = requests.recv().unwrap();

    assert_eq!(request.line, "PUT /things HTTP/1.1");
    assert_eq!(request.body, r#"[{"name":"cart"}]"#);
}
