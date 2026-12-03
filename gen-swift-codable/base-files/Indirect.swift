// This file is written by hand and is not generated. Copy it into the
// module of the generated models.

/// A value that is stored outside the struct that holds it.
///
/// A Swift struct cannot hold itself. A model holds a model of its own
/// cycle through this type, and reads the members of that model as its
/// own: `category.parent?.name`.
///
/// The JSON of an `Indirect` is the JSON of its value, with nothing
/// around it.
@dynamicMemberLookup
public indirect enum Indirect<Value> {
    case value(Value)

    public init(_ value: Value) {
        self = .value(value)
    }

    public var value: Value {
        get {
            switch self {
            case .value(let value): return value
            }
        }
        set {
            self = .value(newValue)
        }
    }

    public subscript<Member>(dynamicMember keyPath: KeyPath<Value, Member>) -> Member {
        value[keyPath: keyPath]
    }
}

extension Indirect: Decodable where Value: Decodable {
    public init(from decoder: any Decoder) throws {
        self = .value(try Value(from: decoder))
    }
}

extension Indirect: Encodable where Value: Encodable {
    public func encode(to encoder: any Encoder) throws {
        try value.encode(to: encoder)
    }
}

extension Indirect: Equatable where Value: Equatable {}
extension Indirect: Hashable where Value: Hashable {}
extension Indirect: Sendable where Value: Sendable {}
