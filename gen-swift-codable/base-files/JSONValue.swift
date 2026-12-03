// This file is written by hand and is not generated. Copy it into the
// module of the generated models.

import Foundation

/// Any JSON value: what a schema that names no type holds, and what a
/// `oneOf` or an `anyOf` with no discriminator holds.
///
/// To read the value of a union as one of its members, call `decode`:
///
///     let cat = try pet.decode(Cat.self)
///
/// To write a member, make the value from it:
///
///     let pet = try JSONValue(encoding: cat)
///
/// Both read and write a `Date` as `JSONCoding` does, so a member with a
/// date and time is the same here and in a response.
public enum JSONValue: Codable, Hashable, Sendable {
    case null
    case bool(Bool)
    /// A number with no fraction. A `Double` holds each integer only up to 2^53.
    case integer(Int64)
    case number(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])

    public init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()

        if container.decodeNil() {
            self = .null
        } else if let value = try? container.decode(Bool.self) {
            self = .bool(value)
        } else if let value = try? container.decode(Int64.self) {
            self = .integer(value)
        } else if let value = try? container.decode(Double.self) {
            self = .number(value)
        } else if let value = try? container.decode(String.self) {
            self = .string(value)
        } else if let value = try? container.decode([JSONValue].self) {
            self = .array(value)
        } else {
            self = .object(try container.decode([String: JSONValue].self))
        }
    }

    /// The JSON value of a model, as `encoder` writes it.
    public init<Model: Encodable>(encoding model: Model, with encoder: JSONEncoder = JSONCoding.encoder()) throws {
        self = try JSONCoding.decoder().decode(JSONValue.self, from: encoder.encode(model))
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.singleValueContainer()

        switch self {
        case .null: try container.encodeNil()
        case .bool(let value): try container.encode(value)
        case .integer(let value): try container.encode(value)
        case .number(let value): try container.encode(value)
        case .string(let value): try container.encode(value)
        case .array(let value): try container.encode(value)
        case .object(let value): try container.encode(value)
        }
    }

    /// The value as a model, as `decoder` reads it. It throws when the
    /// value is not one that the model can read.
    public func decode<Model: Decodable>(_ type: Model.Type, with decoder: JSONDecoder = JSONCoding.decoder()) throws -> Model {
        try decoder.decode(type, from: JSONCoding.encoder().encode(self))
    }
}
