//! Reads and writes the models of the names fixture as JSON, as a project
//! that uses them does.

use sdk::models::types::bike::BikePropertiesKind;
use sdk::models::types::{Figure, Message, Reptile, Shape, Vehicle};

#[test]
fn the_type_of_a_member_is_not_a_value_of_the_discriminator() {
    let square: Figure = serde_json::from_str(r#"{"shape":"Square","side":2.0}"#).unwrap();

    assert!(matches!(square, Figure::Square(_)));

    // The trap: `object` is the type of the schema, and not a value of the property.
    assert!(serde_json::from_str::<Figure>(r#"{"shape":"object","points":3}"#).is_err());
}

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
fn a_member_is_named_by_the_one_value_that_it_allows() {
    // The trap: the two members have the same properties, so the first one
    // takes the JSON of the second.
    let lizard: Reptile = serde_json::from_str(r#"{"kind":"lizard","length":0.2}"#).unwrap();

    assert!(matches!(lizard, Reptile::ReptileOneOf1(_)));

    // The name that the parser gives a member is not a value of the property.
    assert!(serde_json::from_str::<Reptile>(r#"{"kind":"Reptile_oneOf_0"}"#).is_err());
}

#[test]
fn a_union_with_no_discriminator_reads_the_member_that_allows_the_value() {
    // The trap: the two members have the same properties. A `kind` that
    // is a `String` takes each value, so the first member would take the
    // JSON of the second.
    let bike: Vehicle = serde_json::from_str(r#"{"kind":"bike","wheels":2}"#).unwrap();

    assert!(matches!(&bike, Vehicle::Bike(bike) if bike.kind == BikePropertiesKind::Bike));
    assert_eq!(
        serde_json::to_string(&bike).unwrap(),
        r#"{"kind":"bike","wheels":2}"#
    );

    // No member allows the value.
    assert!(serde_json::from_str::<Vehicle>(r#"{"kind":"boat","wheels":0}"#).is_err());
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

#[test]
fn two_inline_enums_of_one_name_keep_their_own_values() {
    // The trap: the second enum has the name of the first, and refuses
    // its own value.
    let message: Message =
        serde_json::from_str(r#"{"kind":"note","Kind":"memo"}"#).unwrap();

    assert_eq!(
        serde_json::to_string(&message).unwrap(),
        r#"{"kind":"note","Kind":"memo"}"#
    );
}
