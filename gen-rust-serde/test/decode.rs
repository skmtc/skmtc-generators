//! Reads and writes the models of the names fixture as JSON, as a project
//! that uses them does.

use sdk::models::types::{Message, Shape};

#[test]
fn a_union_reads_the_member_that_its_discriminator_names() {
    // The trap: a Circle takes this JSON too, because a struct ignores the
    // keys that it does not know.
    let square: Shape = serde_json::from_str(r#"{"shape":"box","side":2.0}"#).unwrap();

    assert!(matches!(&square, Shape::Square(square) if square.side == Some(2.0)));

    let cube: Shape = serde_json::from_str(r#"{"shape":"cube"}"#).unwrap();

    assert!(matches!(cube, Shape::Square(_)));

    let circle: Shape = serde_json::from_str(r#"{"shape":"round","radius":1.5}"#).unwrap();

    assert!(matches!(circle, Shape::Circle(_)));
}

#[test]
fn a_member_keeps_the_discriminator_that_it_declares() {
    let square: Shape = serde_json::from_str(r#"{"shape":"box","side":2.0}"#).unwrap();

    // The member has the property as a field, and writes it once.
    assert!(matches!(&square, Shape::Square(square) if square.shape == "box"));
    assert_eq!(
        serde_json::to_string(&square).unwrap(),
        r#"{"shape":"box","side":2.0}"#
    );
}

#[test]
fn a_value_that_names_no_member_is_an_error() {
    assert!(serde_json::from_str::<Shape>(r#"{"shape":"line"}"#).is_err());
    assert!(serde_json::from_str::<Shape>(r#"{"side":2.0}"#).is_err());
}

#[test]
fn two_keys_of_one_name_are_two_fields() {
    let message: Message =
        serde_json::from_str(r#"{"type":{"code":"a"},"_type":{"label":"b"}}"#).unwrap();

    assert_eq!(message.type_.unwrap().code.as_deref(), Some("a"));
    assert_eq!(message.type_2.unwrap().label.as_deref(), Some("b"));
}
